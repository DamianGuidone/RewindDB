using RewindDB.Application.Services;
using RewindDB.Domain.Entities;
using RewindDB.Infrastructure.Providers;
using RewindDB.Tests.Fakes;

namespace RewindDB.Tests;

public class GrillaYPlanesTests
{
    [Fact]
    public async Task PruebaConSqlite_DevuelveColumnasYSusFilas()
    {
        var dbPath = Path.Combine(Path.GetTempPath(), $"rewind-grilla-{Guid.NewGuid():N}.db");
        try
        {
            var service = new TrialService(
                DbProviderRegistry.CreateDefault(), new FakeClock(), new FakeReporter());
            var profile = new ConnectionProfile("perfil", "sqlite", "local");

            var trial = await service.BeginAsync("sqlite", profile, dbPath, CancellationToken.None);
            await service.ExecuteAsync(
                trial.Id,
                "CREATE TABLE demo (id integer, nombre text); INSERT INTO demo VALUES (1, 'uno');",
                CancellationToken.None);

            var lectura = await service.ExecuteAsync(
                trial.Id, "SELECT id, nombre FROM demo;", CancellationToken.None);

            Assert.Single(lectura);
            Assert.Equal(["id", "nombre"], lectura[0].Columns);
            Assert.Single(lectura[0].Rows!);
            Assert.Equal("uno", lectura[0].Rows![0][1]?.ToString());

            await service.RollbackAsync(trial.Id, CancellationToken.None);
        }
        finally
        {
            if (File.Exists(dbPath))
                File.Delete(dbPath);
        }
    }

    [Fact]
    public void SoloSelectYWithAdmitenPlan()
    {
        Assert.True(ExplainPlanner.IsReadOnlyStatement("SELECT 1"));
        Assert.True(ExplainPlanner.IsReadOnlyStatement("-- comentario\n/* x */ WITH t AS (SELECT 1) SELECT * FROM t"));
        Assert.True(ExplainPlanner.IsReadOnlyStatement("  select id from t"));
        Assert.False(ExplainPlanner.IsReadOnlyStatement("INSERT INTO t VALUES (1)"));
        Assert.False(ExplainPlanner.IsReadOnlyStatement("UPDATE t SET x = 1"));
        // EXPLAIN sin ANALYZE no ejecuta nada, ni siquiera un WITH...DELETE.
        Assert.True(ExplainPlanner.IsReadOnlyStatement("WITH t AS (SELECT 1) DELETE FROM x"));
        Assert.False(ExplainPlanner.IsReadOnlyStatement("SELECTED nonsense"));
        Assert.False(ExplainPlanner.IsReadOnlyStatement(""));
    }

    [Fact]
    public void PlanPorMotor_JsonXmlYTexto()
    {
        var pg = ExplainPlanner.Build("postgresql", "SELECT 1;");
        Assert.Equal("json", pg!.Format);
        Assert.StartsWith("EXPLAIN (FORMAT JSON) SELECT 1", pg.MainQuery, StringComparison.Ordinal);

        var mysql = ExplainPlanner.Build("mysql", "SELECT 1");
        Assert.StartsWith("EXPLAIN FORMAT=JSON SELECT 1", mysql!.MainQuery, StringComparison.Ordinal);

        var sqlite = ExplainPlanner.Build("sqlite", "SELECT 1");
        Assert.Equal("text", sqlite!.Format);
        Assert.StartsWith("EXPLAIN QUERY PLAN", sqlite.MainQuery, StringComparison.Ordinal);

        var sqlServer = ExplainPlanner.Build("sql-server", "SELECT 1");
        Assert.Equal("xml", sqlServer!.Format);
        Assert.Equal(["SET SHOWPLAN_XML ON"], sqlServer.PrefixQueries);
        Assert.Equal(["SET SHOWPLAN_XML OFF"], sqlServer.SuffixQueries);
        Assert.Equal("SELECT 1", sqlServer.MainQuery);
    }

    [Fact]
    public void MotoresSinPlanDevuelvenNulo()
    {
        Assert.Null(ExplainPlanner.Build("oracle", "SELECT 1"));
        Assert.Null(ExplainPlanner.Build("firebird", "SELECT 1"));
    }
}
