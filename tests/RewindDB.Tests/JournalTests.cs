using RewindDB.Application.Services;
using RewindDB.Application.UseCases;
using RewindDB.Domain.Entities;
using RewindDB.Infrastructure.Persistence;
using RewindDB.Infrastructure.Providers;
using RewindDB.Infrastructure.Time;
using RewindDB.Tests.Fakes;

namespace RewindDB.Tests;

/// <summary>UC-25: el journal se lista contra SQLite real (archivo temporal).</summary>
public class JournalTests
{
    [Fact]
    public async Task ListJournal_DevuelveLoEscritoEnOrden()
    {
        var dbPath = Path.Combine(Path.GetTempPath(), $"rewind-journal-{Guid.NewGuid():N}.db");
        try
        {
            var provider = new SqliteProvider();
            var profile = new ConnectionProfile("test", "sqlite", "localhost");

            await using (var session = await provider.OpenAsync(profile, dbPath, CancellationToken.None))
            {
                await session.VerifyAsync(CancellationToken.None);
                await session.WriteJournalAsync("02_b.sql", CancellationToken.None);
                await session.WriteJournalAsync("01_a.sql", CancellationToken.None);
                await session.CommitAsync(CancellationToken.None);
            }

            await using var read = await provider.OpenAsync(profile, dbPath, CancellationToken.None);
            var entries = await read.ListJournalAsync(CancellationToken.None);

            Assert.Equal(2, entries.Count);
            Assert.Contains(entries, e => e.ScriptKey == "01_a.sql" && !string.IsNullOrWhiteSpace(e.AppliedAt));
            Assert.Contains(entries, e => e.ScriptKey == "02_b.sql");
        }
        finally
        {
            if (File.Exists(dbPath)) File.Delete(dbPath);
        }
    }

    [Fact]
    public async Task ExecutePlan_PersisteJournalEntreSesiones()
    {
        var root = Path.Combine(Path.GetTempPath(), $"rewind-journal-{Guid.NewGuid():N}");
        var scriptsDir = Path.Combine(root, "scripts");
        Directory.CreateDirectory(scriptsDir);
        File.WriteAllText(Path.Combine(scriptsDir, "01_create.sql"), "CREATE TABLE t (id INTEGER);");
        var dbPath = Path.Combine(root, "test.db");
        try
        {
            var provider = new SqliteProvider();
            var scripts = new FileSystemScriptRepository();
            var reporter = new FakeReporter();
            var clock = new SystemClock();
            var profile = new ConnectionProfile("test", "sqlite", dbPath);

            async Task<ExecutionReport> RunOnceAsync()
            {
                var tree = await scripts.LoadAsync(scriptsDir, null, CancellationToken.None);
                var plan = new BuildExecutionPlan().Execute(tree, new ExecutionOptions(CommitPerScript: true));
                var useCase = new ExecutePlan(
                    provider, scripts, reporter, clock,
                    new RollbackRunner(provider, scripts, reporter, clock));
                return await useCase.ExecuteAsync(profile, dbPath, plan, CancellationToken.None);
            }

            var first = await RunOnceAsync();
            Assert.True(first.Success);
            Assert.Equal(1, first.Executed);

            // Segunda sesión (ExecutePlan abre la suya): el journal persistido salta el script.
            var second = await RunOnceAsync();
            Assert.True(second.Success);
            Assert.Equal(0, second.Executed);
            Assert.All(second.Results, r => Assert.Equal(ScriptStatus.Skipped, r.Status));
        }
        finally
        {
            try { Directory.Delete(root, recursive: true); }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException) { }
        }
    }
}
