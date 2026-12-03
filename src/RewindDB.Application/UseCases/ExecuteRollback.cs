using RewindDB.Application.Services;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Application.UseCases;

/// <summary>
/// Rollback manual de una lista de scripts ya ejecutados, en orden inverso.
/// </summary>
public sealed class ExecuteRollback(
    IDbProvider provider,
    RollbackRunner runner,
    IProgressReporter reporter,
    IClock clock)
{
    public async Task<ExecutionReport> ExecuteAsync(
        ConnectionProfile profile,
        string database,
        IReadOnlyList<ScriptFile> scripts,
        CancellationToken cancellationToken)
    {
        var report = new ExecutionReport();
        var started = clock.UtcNow;

        await using var session = await provider.OpenAsync(profile, database, cancellationToken);
        await session.VerifyAsync(cancellationToken);
        await runner.ExecuteAsync(session, scripts, report, cancellationToken);

        report.Elapsed = clock.UtcNow - started;
        reporter.ReportSummary(report);
        return report;
    }
}
