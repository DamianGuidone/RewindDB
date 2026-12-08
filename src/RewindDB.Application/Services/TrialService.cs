using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Application.Services;

/// <summary>
/// Probar algo en la base y tirarlo atrás con un comando.
/// Las sentencias de lectura devuelven filas; las de escritura quedan dentro
/// de la transacción hasta CommitTrial o RollbackTrial.
/// </summary>
public sealed class TrialService(
    IDbProviderResolver resolver,
    IClock clock,
    IProgressReporter reporter,
    ITextLocalizer? text = null)
{
    private readonly TrialRegistry _registry = new(text);
    private readonly ITextLocalizer _text = text ?? new PassthroughTextLocalizer();

    public Trial Get(string id) => _registry.Get(id).Trial;

    public async Task<Trial> BeginAsync(
        string providerId,
        ConnectionProfile profile,
        string database,
        CancellationToken cancellationToken)
    {
        var provider = resolver.Get(providerId);
        var session = await provider.OpenAsync(profile, database, cancellationToken);
        await session.VerifyAsync(cancellationToken);

        var trial = new Trial(
            Guid.NewGuid().ToString("N"),
            providerId,
            clock.UtcNow,
            provider.Capabilities.SupportsTransactionalDdl);

        _registry.Add(trial, session, provider);
        return trial;
    }

    public async Task<IReadOnlyList<TrialStatementResult>> ExecuteAsync(
        string trialId,
        string script,
        CancellationToken cancellationToken)
    {
        var (trial, session, provider) = _registry.Get(trialId);
        EnsureOpen(trial);
        trial.Touch(clock.UtcNow);

        if (SqlScriptClassifier.ContainsDdl(script) && !trial.DdlRollbackSafe)
            trial.AddWarning(_text.Get("Trial_DdlWarning"));

        var results = new List<TrialStatementResult>();

        foreach (var statement in provider.SplitStatements(script))
        {
            cancellationToken.ThrowIfCancellationRequested();
            var started = clock.UtcNow;
            string? error = null;
            IReadOnlyList<object?[]>? rows = null;
            IReadOnlyList<string>? columns = null;

            try
            {
                if (SqlScriptClassifier.IsReadOnly(statement))
                {
                    var query = await session.QueryWithColumnsAsync(statement, cancellationToken);
                    rows = query.Rows;
                    columns = query.Columns;
                }
                else
                {
                    await session.ExecuteAsync(statement, cancellationToken);
                }
            }
            catch (Exception ex)
            {
                error = ex.Message;
            }

            var result = new TrialStatementResult(statement, clock.UtcNow - started, error, rows, columns);
            results.Add(result);
            trial.Statements.Add(result);
            trial.Touch(clock.UtcNow);
            reporter.ReportMessage($"[{trialId}] {_text.Get("Trial_Result", statement, error ?? _text.Get("Trial_Ok"))}");
        }

        return results;
    }

    public async Task CommitAsync(string trialId, CancellationToken cancellationToken)
    {
        var (trial, session, _) = _registry.Get(trialId);
        EnsureOpen(trial);
        await session.CommitAsync(cancellationToken);
        trial.Commit();
        await session.DisposeAsync();
        _registry.Remove(trialId);
        reporter.ReportMessage($"[{trialId}] {_text.Get("Trial_Confirmed")}");
    }

    public async Task RollbackAsync(string trialId, CancellationToken cancellationToken)
    {
        var (trial, session, _) = _registry.Get(trialId);
        EnsureOpen(trial);
        await session.RollbackAsync(cancellationToken);
        trial.Rollback();
        await session.DisposeAsync();
        _registry.Remove(trialId);
        reporter.ReportMessage($"[{trialId}] {_text.Get("Trial_Discarded")}");
    }

    public async Task RollbackAllAsync(CancellationToken cancellationToken)
    {
        foreach (var (trial, session) in _registry.All())
        {
            if (trial.Status != TrialStatus.Open)
                continue;
            await session.RollbackAsync(cancellationToken);
            trial.Rollback();
            await session.DisposeAsync();
        }
    }

    /// <summary>Heartbeat de la SPA (UC-03, Fase 3): renueva el TTL del trial abierto.</summary>
    public void Touch(string trialId)
    {
        var trial = _registry.Get(trialId).Trial;
        EnsureOpen(trial);
        trial.Touch(clock.UtcNow);
    }

    /// <summary>
    /// Revierte y disposa las sesiones abiertas cuya inactividad supere el umbral.
    /// Devuelve la cantidad de trials expirados; un id expirado desaparece del
    /// registro, de modo que la siguiente llamada devuelve 404.
    /// </summary>
    public async Task<int> ExpireIdleAsync(TimeSpan idleTimeout, CancellationToken cancellationToken)
    {
        var now = clock.UtcNow;
        var idle = _registry.All()
            .Where(entry => entry.Trial.Status == TrialStatus.Open &&
                            now - entry.Trial.LastActivityAt >= idleTimeout)
            .ToArray();

        foreach (var (trial, session) in idle)
        {
            try
            {
                await session.RollbackAsync(cancellationToken);
                trial.Rollback();
                reporter.ReportMessage($"[{trial.Id}] {_text.Get("Trial_Expired")}");
            }
            catch (Exception ex)
            {
                reporter.ReportMessage($"[{trial.Id}] {_text.Get("Trial_Error", "expire", ex.Message)}");
            }
            finally
            {
                await session.DisposeAsync();
                _registry.Remove(trial.Id);
            }
        }

        return idle.Length;
    }

    private void EnsureOpen(Trial trial)
    {
        if (trial.Status != TrialStatus.Open)
            throw new InvalidOperationException(_text.Get("Trial_AlreadyClosed"));
    }
}
