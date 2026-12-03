using RewindDB.Application.Services;
using RewindDB.Domain.Entities;
using RewindDB.Infrastructure.Providers;
using RewindDB.Tests.Fakes;

namespace RewindDB.Tests;

public class ProviderAndTrialTests
{
    [Fact]
    public void Registro_CubreLosNueveMotores()
    {
        var ids = DbProviderRegistry.CreateDefault().All.Select(p => p.Id).ToArray();

        Assert.Equal(9, ids.Length);
        Assert.Contains("postgresql", ids);
        Assert.Contains("sql-server", ids);
        Assert.Contains("sqlite", ids);
        Assert.Contains("mysql", ids);
        Assert.Contains("mariadb", ids);
        Assert.Contains("oracle", ids);
        Assert.Contains("duckdb", ids);
        Assert.Contains("cockroachdb", ids);
        Assert.Contains("firebird", ids);
    }

    [Fact]
    public void Capacidades_ReflejanQueMysqlYOracleNoReviertenDdl()
    {
        var registry = DbProviderRegistry.CreateDefault();

        Assert.False(registry.Get("mysql").Capabilities.SupportsTransactionalDdl);
        Assert.False(registry.Get("mariadb").Capabilities.SupportsTransactionalDdl);
        Assert.False(registry.Get("oracle").Capabilities.SupportsTransactionalDdl);
        Assert.True(registry.Get("postgresql").Capabilities.SupportsTransactionalDdl);
        Assert.True(registry.Get("sql-server").Capabilities.SupportsTransactionalDdl);
        Assert.True(registry.Get("sqlite").Capabilities.SupportsTransactionalDdl);
    }

    [Fact]
    public void Separadores_SonEspecificosPorMotor()
    {
        Assert.Equal(2, StatementSplitter.SplitOnGo("SELECT 1\nGO\nSELECT 2\nGO\n").Count);
        var mysql = StatementSplitter.SplitOnDelimiter(
            "DELIMITER $$\nCREATE PROCEDURE p() BEGIN SELECT 1; END$$\nDELIMITER ;\nSELECT 2;");
        Assert.Equal(2, mysql.Count);
        Assert.Contains("END$$", mysql[0]);
        Assert.Equal("SELECT 2;", mysql[1]);
        Assert.Equal(2, StatementSplitter.SplitOracle(
            "CREATE OR REPLACE PROCEDURE p AS BEGIN NULL; END;\n/\nSELECT 1 FROM dual;").Count);
    }

    [Fact]
    public async Task PruebaConSqlite_ConsultaFilasYDescartaCambios()
    {
        var dbPath = Path.Combine(Path.GetTempPath(), $"rewind-{Guid.NewGuid():N}.db");
        try
        {
            var service = new TrialService(
                DbProviderRegistry.CreateDefault(), new FakeClock(), new FakeReporter());
            var profile = new ConnectionProfile("perfil", "sqlite", "local");

            var trial = await service.BeginAsync("sqlite", profile, dbPath, CancellationToken.None);
            await service.ExecuteAsync(trial.Id, "CREATE TABLE demo (id integer);", CancellationToken.None);

            var escrituras = await service.ExecuteAsync(
                trial.Id, "INSERT INTO demo VALUES (1); INSERT INTO demo VALUES (2);", CancellationToken.None);
            Assert.All(escrituras, r => Assert.Null(r.Error));

            var lectura = await service.ExecuteAsync(trial.Id, "SELECT id FROM demo;", CancellationToken.None);
            Assert.Single(lectura);
            Assert.Equal(2, lectura[0].Rows!.Count);

            await service.RollbackAsync(trial.Id, CancellationToken.None);
            Assert.Equal(TrialStatus.RolledBack, trial.Status);

            await using var verification = await new SqliteProvider()
                .OpenAsync(profile, dbPath, CancellationToken.None);
            var tables = await verification.QueryAsync(
                "SELECT name FROM sqlite_master WHERE type='table' AND name='demo'",
                CancellationToken.None);
            Assert.Empty(tables);
        }
        finally
        {
            if (File.Exists(dbPath))
                File.Delete(dbPath);
        }
    }

    [Fact]
    public async Task DdlNoTransaccional_AgregaAdvertencia()
    {
        var provider = new FakeProvider(transactionalDdl: false);
        var service = new TrialService(
            new FakeResolver(provider),
            new FakeClock(),
            new FakeReporter(),
            new RewindDB.Infrastructure.Localization.ResourceTextLocalizer("es-AR"));
        var trial = await service.BeginAsync(
            "fake", new ConnectionProfile("perfil", "fake", "servidor"), "db", CancellationToken.None);

        var result = await service.ExecuteAsync(
            trial.Id, "CREATE TABLE demo (id int);", CancellationToken.None);

        Assert.Null(result[0].Error);
        Assert.Contains(trial.Warnings, w => w.Contains("DDL", StringComparison.Ordinal));
    }
}
