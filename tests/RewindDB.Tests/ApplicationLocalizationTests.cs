using RewindDB.Application.Services;
using RewindDB.Application.UseCases;
using RewindDB.Domain.Entities;
using RewindDB.Infrastructure.Localization;
using RewindDB.Tests.Fakes;

namespace RewindDB.Tests;

/// <summary>
/// Verifica que los mensajes producidos dentro de Application respeten la
/// cultura inyectada (criterio de aceptación del Issue #3 / UC-02).
/// </summary>
public class ApplicationLocalizationTests
{
    private static ConnectionProfile Profile => new("perfil", "fake", "servidor");

    [Fact]
    public async Task ExecutePlan_PublicaMensajesLocalizadosEnIngles()
    {
        var provider = new FakeProvider();
        provider.Session.Journal.Add("a.sql");
        var scripts = new FakeScripts();
        scripts.Contents["b.sql"] = "SELECT 2";

        var root = new ScriptGroup("raiz", "raiz");
        root.AddScript(new ScriptFile("a.sql"));
        root.AddScript(new ScriptFile("b.sql"));
        var plan = new BuildExecutionPlan().Execute(root, new ExecutionOptions());

        var reporter = new FakeReporter();
        var text = new ResourceTextLocalizer("en");
        var runner = new RollbackRunner(provider, scripts, reporter, new FakeClock(), text);

        await new ExecutePlan(provider, scripts, reporter, new FakeClock(), runner, text)
            .ExecuteAsync(Profile, "db", plan, CancellationToken.None);

        Assert.Contains("Skipped a.sql: already applied", reporter.Messages);
        Assert.Contains("Executing b.sql", reporter.Messages);
    }

    [Fact]
    public async Task RollbackRunner_PublicaErrorLocalizadoEnIngles()
    {
        var provider = new FakeProvider();
        var scripts = new FakeScripts();
        scripts.Contents["a_rollback.sql"] = "BOOM";
        var reporter = new FakeReporter();
        var script = new ScriptFile("a.sql") { RollbackPath = "a_rollback.sql" };

        await new RollbackRunner(
                provider,
                scripts,
                reporter,
                new FakeClock(),
                new ResourceTextLocalizer("en"))
            .ExecuteAsync(provider.Session, [script], new ExecutionReport(), CancellationToken.None);

        Assert.Contains(
            reporter.Messages,
            m => m.StartsWith("ROLLBACK ERROR a.sql:", StringComparison.Ordinal));
    }

    [Fact]
    public void TrialRegistry_IdInexistenteSeLocalizaSegunCultura()
    {
        var en = Assert.Throws<KeyNotFoundException>(
            () => new TrialRegistry(new ResourceTextLocalizer("en")).Get("abc"));
        var es = Assert.Throws<KeyNotFoundException>(
            () => new TrialRegistry(new ResourceTextLocalizer("es-AR")).Get("abc"));

        Assert.Equal("Trial not found: abc", en.Message);
        Assert.Equal("Prueba no encontrada: abc", es.Message);
    }

    [Fact]
    public void TrialRegistry_SinLocalizadorUsaPassthrough()
    {
        var ex = Assert.Throws<KeyNotFoundException>(() => new TrialRegistry().Get("abc"));

        Assert.Equal("Trial_NotFound", ex.Message);
    }

    [Fact]
    public async Task TrialService_UsaClavesLocalizadasParaEstadoYResultado()
    {
        var en = new ResourceTextLocalizer("en");
        Assert.Equal("OK", en.Get("Trial_Ok"));
        Assert.Equal(
            "The trial was already committed or discarded.",
            en.Get("Trial_AlreadyClosed"));
        Assert.Equal(
            "La prueba ya fue confirmada o descartada.",
            new ResourceTextLocalizer("es-AR").Get("Trial_AlreadyClosed"));

        var reporter = new FakeReporter();
        var service = new TrialService(
            new FakeResolver(new FakeProvider()), new FakeClock(), reporter, en);
        var trial = await service.BeginAsync("fake", Profile, "db", CancellationToken.None);
        await service.ExecuteAsync(trial.Id, "SELECT 1;", CancellationToken.None);

        Assert.Contains(reporter.Messages, m => m.Contains("OK", StringComparison.Ordinal));
    }
}
