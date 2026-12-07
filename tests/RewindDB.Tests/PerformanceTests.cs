using System.Diagnostics;
using RewindDB.Application.Services;
using RewindDB.Application.UseCases;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;
using RewindDB.Infrastructure.Persistence;
using RewindDB.Infrastructure.Providers;
using RewindDB.Infrastructure.Time;
using RewindDB.Tests.Fakes;

namespace RewindDB.Tests;

/// <summary>
/// Objetivos confirmados en docs/MAPEO.md. Se miden con Stopwatch real,
/// no con suposiciones. Pueden filtrarse por Trait Category=Performance.
/// </summary>
public class PerformanceTests
{
    private const string Script = "SELECT 1;";

    [Fact]
    [Trait("Category", "Performance")]
    public async Task Cargar5000Scripts_MenosDe2Segundos()
    {
        var root = CreateScriptTree(5000, 50);
        try
        {
            var repository = new FileSystemScriptRepository();
            var timer = Stopwatch.StartNew();
            var tree = await repository.LoadAsync(
                Path.Combine(root, "scripts"), null, CancellationToken.None);
            timer.Stop();

            Assert.Equal(5000, tree.Count());
            Assert.True(timer.Elapsed < TimeSpan.FromSeconds(2),
                $"Cargó 5.000 scripts en {timer.ElapsedMilliseconds} ms (límite 2.000 ms)");
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    [Trait("Category", "Performance")]
    public async Task CalcularPlan_MenosDe500Milisegundos()
    {
        var root = CreateScriptTree(5000, 50);
        try
        {
            var tree = await new FileSystemScriptRepository().LoadAsync(
                Path.Combine(root, "scripts"), null, CancellationToken.None);

            var timer = Stopwatch.StartNew();
            var plan = new BuildExecutionPlan().Execute(tree, new ExecutionOptions(DryRun: true));
            timer.Stop();

            Assert.Equal(5000, plan.Scripts.Count);
            Assert.True(timer.Elapsed < TimeSpan.FromMilliseconds(500),
                $"Calculó el plan en {timer.ElapsedMilliseconds} ms (límite 500 ms)");
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    [Trait("Category", "Performance")]
    public async Task Aplicar1000Scripts_MenosDe60Segundos()
    {
        var root = CreateScriptTree(1000, 10);
        try
        {
            var provider = new SqliteProvider();
            var scripts = new FileSystemScriptRepository();
            var reporter = new FakeReporter();
            var clock = new SystemClock();
            var tree = await scripts.LoadAsync(Path.Combine(root, "scripts"), null, CancellationToken.None);
            var plan = new BuildExecutionPlan().Execute(tree, new ExecutionOptions(CommitPerScript: true));

            var useCase = new ExecutePlan(
                provider, scripts, reporter, clock,
                new RollbackRunner(provider, scripts, reporter, clock));

            var timer = Stopwatch.StartNew();
            var report = await useCase.ExecuteAsync(
                new ConnectionProfile("perf", "sqlite", "local"),
                ":memory:",
                plan,
                CancellationToken.None);
            timer.Stop();

            Assert.True(report.Success, $"Errores: {report.Errors}");
            Assert.Equal(1000, report.Executed);
            Assert.True(timer.Elapsed < TimeSpan.FromSeconds(60),
                $"Aplicó 1.000 scripts en {timer.Elapsed.TotalSeconds:F2}s (límite 60s)");
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    [Trait("Category", "Performance")]
    public async Task Cancelacion_MenosDe100Milisegundos()
    {
        var root = CreateScriptTree(1000, 10);
        try
        {
            var provider = new SqliteProvider();
            var scripts = new FileSystemScriptRepository();
            // Determinista (UC-14): el reporter cancela al primer script; con un delay
            // fijo, en runners rápidos los 1.000 scripts terminan antes y no hay excepción.
            using var cancellation = new CancellationTokenSource();
            var reporter = new CancellingReporter(cancellation);
            var clock = new SystemClock();
            var tree = await scripts.LoadAsync(Path.Combine(root, "scripts"), null, CancellationToken.None);
            var plan = new BuildExecutionPlan().Execute(tree, new ExecutionOptions(CommitPerScript: true));

            var useCase = new ExecutePlan(
                provider, scripts, reporter, clock,
                new RollbackRunner(provider, scripts, reporter, clock));

            // Warm-up: la primera apertura de SQLite crea el journal y mide el arranque frío,
            // no la respuesta a la cancelación.
            await using (var warmUp = await provider.OpenAsync(
                new ConnectionProfile("perf", "sqlite", "local"), ":memory:", CancellationToken.None))
            {
                await warmUp.VerifyAsync(CancellationToken.None);
            }

            var timer = Stopwatch.StartNew();
            await Assert.ThrowsAnyAsync<OperationCanceledException>(() =>
                useCase.ExecuteAsync(
                    new ConnectionProfile("perf", "sqlite", "local"),
                    ":memory:",
                    plan,
                    cancellation.Token));
            timer.Stop();

            Assert.True(timer.Elapsed < TimeSpan.FromMilliseconds(100),
                $"Canceló en {timer.ElapsedMilliseconds} ms (límite 100 ms)");
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    /// <summary>Cancela en el primer reporte de script; el presupuesto (100 ms) no cambia.</summary>
    private sealed class CancellingReporter(CancellationTokenSource source) : IProgressReporter
    {
        private bool _cancelled;

        public void Report(ScriptFile script, string message)
        {
            if (_cancelled) return;
            _cancelled = true;
            source.Cancel();
        }

        public void ReportMessage(string message) { }

        public void ReportSummary(ExecutionReport report) { }
    }

    private static string CreateScriptTree(int count, int folders)
    {
        var root = Path.Combine(Path.GetTempPath(), $"rewind-perf-{Guid.NewGuid():N}");
        var scripts = Path.Combine(root, "scripts");
        Directory.CreateDirectory(scripts);

        var perFolder = count / folders;
        for (var folder = 0; folder < folders; folder++)
        {
            var directory = Path.Combine(scripts, $"grupo{folder:000}");
            Directory.CreateDirectory(directory);
            for (var index = 0; index < perFolder; index++)
                File.WriteAllText(Path.Combine(directory, $"{index:0000}.sql"), Script);
        }
        return root;
    }
}
