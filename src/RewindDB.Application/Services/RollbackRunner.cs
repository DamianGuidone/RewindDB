using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Application.Services;

/// <summary>
/// Ejecuta rollbacks en orden inverso. Compartido por ExecutePlan y ExecuteRollback.
/// </summary>
public sealed class RollbackRunner(
    IDbProvider provider,
    IScriptRepository scripts,
    IProgressReporter reporter,
    IClock clock,
    ITextLocalizer? text = null)
{
    private readonly ITextLocalizer _text = text ?? new PassthroughTextLocalizer();
    public async Task ExecuteAsync(
        IDbSession session,
        IEnumerable<ScriptFile> scriptsToRollback,
        ExecutionReport report,
        CancellationToken cancellationToken)
    {
        foreach (var script in scriptsToRollback)
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (script.RollbackPath is null)
                continue;

            var started = clock.UtcNow;
            reporter.Report(script, _text.Get("Rollback_Running", script.Name));

            try
            {
                var rollback = new ScriptFile(script.RollbackPath);
                var content = await scripts.ReadAsync(rollback, cancellationToken);

                foreach (var statement in provider.SplitStatements(content))
                {
                    if (string.IsNullOrWhiteSpace(statement))
                        continue;
                    await session.ExecuteAsync(statement, cancellationToken);
                }

                await session.CommitAsync(cancellationToken);
                script.MarkRollbackSuccess(clock.UtcNow - started);
                report.AddRollback(script.Name, script.RollbackStatus, script.RollbackMessage);
            }
            catch (Exception ex)
            {
                await session.RollbackAsync(cancellationToken);
                script.MarkRollbackError(ex.Message);
                report.AddRollback(script.Name, script.RollbackStatus, ex.Message);
                reporter.Report(script, _text.Get("Rollback_Error", script.Name, ex.Message));
            }
        }
    }
}
