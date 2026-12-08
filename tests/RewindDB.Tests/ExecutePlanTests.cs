using RewindDB.Application.Services;
using RewindDB.Application.UseCases;
using RewindDB.Domain.Entities;
using RewindDB.Tests.Fakes;

namespace RewindDB.Tests;

public class ExecutePlanTests
{
    private static ExecutePlan Build(FakeProvider provider, FakeScripts scripts, FakeClock clock, FakeReporter reporter) =>
        new(
            provider,
            scripts,
            reporter,
            clock,
            new RollbackRunner(provider, scripts, reporter, clock));

    private static ConnectionProfile Profile => new("perfil", "fake", "servidor");

    [Fact]
    public async Task DryRun_NoAbreConexionYMarcaOmitidos()
    {
        var provider = new FakeProvider();
        var root = new ScriptGroup("raiz", "raiz");
        root.AddScript(new ScriptFile("a.sql"));
        var plan = new BuildExecutionPlan().Execute(root, new ExecutionOptions(DryRun: true));

        var useCase = Build(provider, new FakeScripts(), new FakeClock(), new FakeReporter());
        var report = await useCase.ExecuteAsync(Profile, "db", plan, CancellationToken.None);

        Assert.Equal(0, provider.OpenCount);
        Assert.All(report.Results, r => Assert.Equal(ScriptStatus.Skipped, r.Status));
    }

    [Fact]
    public async Task OmiteScriptsYaAplicadosSegunJournal()
    {
        var provider = new FakeProvider();
        provider.Session.Journal.Add("a.sql");

        var scripts = new FakeScripts();
        scripts.Contents["a.sql"] = "SELECT 1";
        scripts.Contents["b.sql"] = "SELECT 2";

        var root = new ScriptGroup("raiz", "raiz");
        root.AddScript(new ScriptFile("a.sql"));
        root.AddScript(new ScriptFile("b.sql"));
        var plan = new BuildExecutionPlan().Execute(root, new ExecutionOptions());

        var report = await Build(provider, scripts, new FakeClock(), new FakeReporter())
            .ExecuteAsync(Profile, "db", plan, CancellationToken.None);

        Assert.Equal(ScriptStatus.Skipped, report.Results[0].Status);
        Assert.Equal(ScriptStatus.Success, report.Results[1].Status);
        Assert.DoesNotContain("SELECT 1", provider.Session.Statements);
        Assert.Contains("SELECT 2", provider.Session.Statements);
    }

    [Fact]
    public void OrdenDelCliente_MandaSobreElOrdenDelArbol()
    {
        var root = new ScriptGroup("raiz", "raiz");
        root.AddScript(new ScriptFile("a.sql"));
        root.AddScript(new ScriptFile("b.sql"));
        root.AddScript(new ScriptFile("c.sql"));

        var plan = new BuildExecutionPlan().Execute(
            root, new ExecutionOptions(), orderedPaths: ["c.sql", "a.sql"]);

        // Lo no listado conserva el orden de árbol al final.
        Assert.Equal(["c.sql", "a.sql", "b.sql"], plan.Scripts.Select(s => s.RelativePath));
    }

    [Fact]
    public async Task ConStopOnFirstError_EjecutaRollbackDeLosExitososEnOrdenInverso()
    {
        var provider = new FakeProvider();
        var scripts = new FakeScripts();
        scripts.Contents["a.sql"] = "SELECT 1";
        scripts.Contents["b.sql"] = "BOOM";
        scripts.Contents["a_rollback.sql"] = "ROLLBACK-A";

        var root = new ScriptGroup("raiz", "raiz");
        var first = new ScriptFile("a.sql") { RollbackPath = "a_rollback.sql", RollbackSelected = true };
        root.AddScript(first);
        root.AddScript(new ScriptFile("b.sql"));
        var plan = new BuildExecutionPlan().Execute(
            root,
            new ExecutionOptions(StopOnFirstError: true, RollbackSuccessfulOnFailure: true));

        var reporter = new FakeReporter();
        var report = await Build(provider, scripts, new FakeClock(), reporter)
            .ExecuteAsync(Profile, "db", plan, CancellationToken.None);

        Assert.Equal(1, report.Errors);
        Assert.Contains("ROLLBACK-A", provider.Session.Statements);
        Assert.Contains(report.Results, r => r.Name == "rollback:a.sql");
        Assert.Equal(ScriptStatus.Success, first.RollbackStatus);
    }

    [Fact]
    public async Task CancelacionSePropagaAntesDeEjecutar()
    {
        var provider = new FakeProvider();
        var root = new ScriptGroup("raiz", "raiz");
        root.AddScript(new ScriptFile("a.sql"));
        var plan = new BuildExecutionPlan().Execute(root, new ExecutionOptions());
        using var cts = new CancellationTokenSource();
        cts.Cancel();

        await Assert.ThrowsAsync<OperationCanceledException>(() =>
            Build(provider, new FakeScripts(), new FakeClock(), new FakeReporter())
                .ExecuteAsync(Profile, "db", plan, cts.Token));

        Assert.Empty(provider.Session.Statements);
    }
}
