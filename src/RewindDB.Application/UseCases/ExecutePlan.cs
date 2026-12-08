using RewindDB.Application.Services;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Application.UseCases;

/// <summary>
/// Aplica un plan. Decisiones de negocio (orden, idempotencia, commit, rollback y cancelación)
/// viven acá; el proveedor sólo sabe ejecutar sentencias.
/// </summary>
public sealed class ExecutePlan(
    IDbProvider provider,
    IScriptRepository scripts,
    IProgressReporter reporter,
    IClock clock,
    RollbackRunner rollbackRunner,
    ITextLocalizer? text = null)
{
    private readonly ITextLocalizer _text = text ?? new PassthroughTextLocalizer();
    public async Task<ExecutionReport> ExecuteAsync(
        ConnectionProfile profile,
        string database,
        ExecutionPlan plan,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var report = new ExecutionReport();
        var started = clock.UtcNow;

        if (plan.Options.DryRun)
        {
            foreach (var script in plan.Scripts)
            {
                script.MarkSkipped();
                report.Add(script);
            }
            report.Elapsed = clock.UtcNow - started;
            reporter.ReportSummary(report);
            return report;
        }

        await using var session = await provider.OpenAsync(profile, database, cancellationToken);
        await session.VerifyAsync(cancellationToken);

        var executed = new List<ScriptFile>();

        foreach (var script in plan.Scripts)
        {
            cancellationToken.ThrowIfCancellationRequested();

            var alreadyApplied = await session.ReadJournalAsync(script.RelativePath, cancellationToken);
            if (alreadyApplied is not null)
            {
                script.MarkSkipped();
                report.Add(script);
                reporter.Report(script, _text.Get("Exec_Skipped", script.Name));
                continue;
            }

            var stepStarted = clock.UtcNow;
            script.MarkRunning();
            reporter.Report(script, _text.Get("Exec_Running", script.Name));

            try
            {
                var content = await scripts.ReadAsync(script, cancellationToken);

                foreach (var statement in provider.SplitStatements(content))
                {
                    if (string.IsNullOrWhiteSpace(statement))
                        continue;
                    await session.ExecuteAsync(statement, cancellationToken);
                }

                // UC-25: el journal va dentro de la misma transacción que el script;
                // escribirlo después del commit lo dejaba en una tx que se perdía al cerrar.
                await session.WriteJournalAsync(script.RelativePath, cancellationToken);

                if (plan.Options.CommitPerScript)
                    await session.CommitAsync(cancellationToken);
                script.MarkSuccess(clock.UtcNow - stepStarted);
                executed.Add(script);
                report.Add(script);
            }
            catch (Exception ex)
            {
                if (!plan.Options.CommitPerScript)
                    await session.RollbackAsync(cancellationToken);

                script.MarkError(clock.UtcNow - stepStarted, ex.Message);
                report.Add(script);
                reporter.Report(script, _text.Get("Exec_Error", script.Name, ex.Message));

                if (plan.Options.StopOnFirstError)
                {
                    if (plan.Options.RollbackSuccessfulOnFailure && plan.Options.CommitPerScript)
                        await rollbackRunner.ExecuteAsync(session, executed, report, cancellationToken);
                    break;
                }
            }
        }

        if (!plan.Options.CommitPerScript && report.Success)
            await session.CommitAsync(cancellationToken);

        report.Elapsed = clock.UtcNow - started;
        reporter.ReportSummary(report);
        return report;
    }
}
