using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Application.UseCases;

/// <summary>
/// Deshace un script ya aplicado: ejecuta su rollback, borra la entrada
/// del journal y confirma. Así el script puede volver a aplicarse después.
/// </summary>
public sealed class UndoApplied(
    IDbProvider provider,
    IScriptRepository scripts,
    IProgressReporter reporter,
    IClock clock,
    ITextLocalizer text)
{
    public async Task<ExecutionReport> ExecuteAsync(
        ConnectionProfile profile,
        string database,
        ScriptFile applied,
        CancellationToken cancellationToken)
    {
        if (applied.RollbackPath is null)
            throw new InvalidOperationException(text.Get("Undo_NoRollback", applied.Name));

        var report = new ExecutionReport();
        await using var session = await provider.OpenAsync(profile, database, cancellationToken);
        var started = clock.UtcNow;

        var rollback = new ScriptFile(applied.RollbackPath);
        var content = await scripts.ReadAsync(rollback, cancellationToken);

        foreach (var statement in provider.SplitStatements(content))
        {
            if (string.IsNullOrWhiteSpace(statement))
                continue;
            await session.ExecuteAsync(statement, cancellationToken);
        }

        await session.DeleteJournalAsync(applied.RelativePath, cancellationToken);
        await session.CommitAsync(cancellationToken);

        applied.MarkRollbackSuccess(clock.UtcNow - started);
        report.AddRollback(applied.Name, applied.RollbackStatus, applied.RollbackMessage);
        reporter.ReportMessage(text.Get("Undo_Done", applied.Name));
        return report;
    }
}
