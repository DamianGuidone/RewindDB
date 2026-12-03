using RewindDB.Application.Services;
using RewindDB.Application.UseCases;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;
using RewindDB.Infrastructure.Localization;
using RewindDB.Tests.Fakes;

namespace RewindDB.Tests;

public class ImpactAndUndoTests
{
    private static readonly ITextLocalizer Spanish = new ResourceTextLocalizer("es-AR");

    [Fact]
    public void CountRewrite_ConstruyeCountParaDeleteConWhere()
    {
        Assert.Equal(
            "SELECT COUNT(*) FROM demo WHERE id = 1",
            CountRewrite.TryBuild("DELETE FROM demo WHERE id = 1"));
        Assert.True(CountRewrite.HasWhere("DELETE FROM demo WHERE id = 1"));
        Assert.False(CountRewrite.HasWhere("DELETE FROM demo"));
        Assert.Null(CountRewrite.TryBuild("SELECT 1"));
    }

    [Fact]
    public async Task PreviewImpact_AvisaDdlNoReversibleYCuentaFilas()
    {
        var provider = new FakeProvider(transactionalDdl: false);
        provider.Session.QueryResults["SELECT COUNT(*) FROM demo WHERE id = 1"] =
            [new object?[] { 7L }];

        var scripts = new FakeScripts();
        scripts.Contents["ddl.sql"] = "CREATE TABLE demo (id int);";
        scripts.Contents["delete.sql"] = "DELETE FROM demo WHERE id = 1;";

        var plan = new[]
        {
            new ScriptFile("ddl.sql"),
            new ScriptFile("delete.sql")
        };

        var report = await new PreviewImpact(provider, scripts, Spanish)
            .ExecuteAsync(new ConnectionProfile("p", "fake", "srv"), "db", plan, CancellationToken.None);

        Assert.Equal(2, report.Items.Count);
        Assert.Equal(ImpactCategory.Ddl, report.Items[0].Category);
        Assert.False(report.Items[0].Reversible);
        Assert.Contains(report.Items[0].Warnings, w => w.Contains("DDL", StringComparison.Ordinal));

        Assert.Equal(ImpactCategory.Write, report.Items[1].Category);
        Assert.Equal(7, report.Items[1].EstimatedRows);
        Assert.Empty(report.Items[1].Warnings);
    }

    [Fact]
    public async Task PreviewImpact_AvisaEscrituraSinWhere()
    {
        var provider = new FakeProvider();
        var scripts = new FakeScripts();
        scripts.Contents["todo.sql"] = "DELETE FROM demo;";

        var report = await new PreviewImpact(provider, scripts, Spanish)
            .ExecuteAsync(
                new ConnectionProfile("p", "fake", "srv"), "db",
                [new ScriptFile("todo.sql")], CancellationToken.None);

        var item = Assert.Single(report.Items);
        Assert.NotEmpty(item.Warnings);
        Assert.Contains("WHERE", item.Warnings[0], StringComparison.Ordinal);
    }

    [Fact]
    public async Task Undo_EjecutaRollbackYBorraEntradaDelJournal()
    {
        var provider = new FakeProvider();
        provider.Session.Journal.Add("01_delete.sql");

        var scripts = new FakeScripts();
        scripts.Contents["01_delete_VOLVER.sql"] = "INSERT INTO demo VALUES (1);";
        var applied = new ScriptFile("01_delete.sql")
        {
            RollbackPath = "01_delete_VOLVER.sql"
        };

        var reporter = new FakeReporter();
        var useCase = new UndoApplied(provider, scripts, reporter, new FakeClock(), Spanish);
        var report = await useCase.ExecuteAsync(
            new ConnectionProfile("p", "fake", "srv"), "db", applied, CancellationToken.None);

        Assert.True(report.Success);
        Assert.Contains("INSERT INTO demo VALUES (1)", provider.Session.Statements);
        Assert.DoesNotContain("01_delete.sql", provider.Session.Journal);
        Assert.Equal(1, provider.Session.Commits);
        Assert.Equal(ScriptStatus.Success, applied.RollbackStatus);
    }
}
