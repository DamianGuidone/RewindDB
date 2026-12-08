using RewindDB.Domain.Entities;
using RewindDB.Infrastructure.Providers;

namespace RewindDB.Tests;

public class ObjectCatalogTests
{
    [Fact]
    public void DetectaCreateOrAlterProcedureSqlServer()
    {
        var parsed = ObjectCatalog.Parse(
            "CREATE OR ALTER PROCEDURE dbo.usp_Vender @Id int AS SELECT 1;");

        Assert.NotNull(parsed);
        Assert.Equal("PROCEDURE", parsed.ObjectType);
        Assert.Equal("dbo", parsed.Schema);
        Assert.Equal("usp_Vender", parsed.Name);
        Assert.Equal("dbo.usp_Vender", parsed.QualifiedName);
    }

    [Fact]
    public void DetectaFuncionPostgresConSchemaEntreComillas()
    {
        var parsed = ObjectCatalog.Parse(
            "CREATE OR REPLACE FUNCTION \"ventas\".\"fn_total\"(int) RETURNS int AS $$ SELECT 1 $$;");

        Assert.NotNull(parsed);
        Assert.Equal("FUNCTION", parsed.ObjectType);
        Assert.Equal("ventas", parsed.Schema);
        Assert.Equal("fn_total", parsed.Name);
    }

    [Fact]
    public void DetectaVistaSinSchemaYAliasProc()
    {
        var vista = ObjectCatalog.Parse("CREATE VIEW v_ventas AS SELECT 1;");
        var proc = ObjectCatalog.Parse("CREATE PROC usp_x AS SELECT 1;");

        Assert.Equal("VIEW", vista!.ObjectType);
        Assert.Null(vista.Schema);
        Assert.Equal("PROCEDURE", proc!.ObjectType);
    }

    [Fact]
    public void SinObjetoDevuelveNull()
    {
        Assert.Null(ObjectCatalog.Parse("INSERT INTO t VALUES (1); SELECT 1;"));
        Assert.Null(ObjectCatalog.Parse(""));
    }

    [Fact]
    public void ConsultaSqlServerUsaSchemaPorDefectoYEscapes()
    {
        var parsed = new ParsedScriptObject("PROCEDURE", null, "usp_O'Brien");
        var query = ObjectCatalog.BuildDefinitionQuery("sql-server", parsed);

        Assert.Contains("sys.sql_modules", query, StringComparison.Ordinal);
        Assert.Contains("'usp_O''Brien'", query, StringComparison.Ordinal);
        Assert.Contains("'dbo'", query, StringComparison.Ordinal);
    }

    [Fact]
    public void ConsultaPostgresPorTipo()
    {
        var funcion = new ParsedScriptObject("FUNCTION", "public", "fn_x");
        Assert.Contains("pg_get_functiondef", ObjectCatalog.BuildDefinitionQuery("postgresql", funcion), StringComparison.Ordinal);

        var vista = new ParsedScriptObject("VIEW", null, "v_x");
        var queryVista = ObjectCatalog.BuildDefinitionQuery("postgresql", vista);
        Assert.Contains("pg_get_viewdef", queryVista, StringComparison.Ordinal);
        Assert.Contains("'public'", queryVista, StringComparison.Ordinal);

        var trigger = new ParsedScriptObject("TRIGGER", null, "trg_x");
        Assert.Contains("pg_get_triggerdef", ObjectCatalog.BuildDefinitionQuery("cockroachdb", trigger), StringComparison.Ordinal);
    }

    [Fact]
    public void MotoresSinSoporteDevuelvenQueryNula()
    {
        var parsed = new ParsedScriptObject("PROCEDURE", "dbo", "usp_x");

        Assert.Null(ObjectCatalog.BuildDefinitionQuery("oracle", parsed));
        Assert.Null(ObjectCatalog.BuildDefinitionQuery("firebird", parsed));
        Assert.Null(ObjectCatalog.BuildDefinitionQuery("sqlite", parsed));
        Assert.NotNull(ObjectCatalog.BuildDefinitionQuery(
            "sqlite", new ParsedScriptObject("VIEW", null, "v_x")));
    }

    [Fact]
    public void ComponeVistaPostgresConEncabezado()
    {
        var parsed = new ParsedScriptObject("VIEW", "public", "v_x");
        var rows = new object?[][]
        {
            new object?[] { "SELECT id FROM ventas" },
        };

        var definition = ObjectCatalog.ComposeDefinition("postgresql", parsed, rows);

        Assert.StartsWith("CREATE VIEW public.v_x AS", definition, StringComparison.Ordinal);
        Assert.EndsWith(";", definition, StringComparison.Ordinal);
    }

    [Fact]
    public void SinFilasNoHayDefinicion()
    {
        var parsed = new ParsedScriptObject("VIEW", "dbo", "v_x");

        Assert.Null(ObjectCatalog.ComposeDefinition(
            "sql-server", parsed, Array.Empty<object?[]>()));
    }

    [Fact]
    public void MySqlUsaLaColumnaDeDefinicionCompleta()
    {
        var parsed = new ParsedScriptObject("PROCEDURE", null, "usp_x");
        var rows = new object?[][]
        {
            new object?[] { "usp_x", "utf8mb4", "CREATE PROCEDURE usp_x() BEGIN SELECT 1; END" },
        };

        var definition = ObjectCatalog.ComposeDefinition("mysql", parsed, rows);

        Assert.Contains("CREATE PROCEDURE usp_x()", definition, StringComparison.Ordinal);
    }

    [Fact]
    public void RollbackExistenteSqlServerPasaACreateOrAlter()
    {
        var parsed = new ParsedScriptObject("PROCEDURE", "dbo", "usp_x");
        var rollback = ObjectCatalog.BuildRollback(
            "sql-server", parsed, "CREATE PROCEDURE dbo.usp_x AS SELECT 1");

        Assert.Contains("CREATE OR ALTER PROCEDURE dbo.usp_x", rollback, StringComparison.Ordinal);
        Assert.Contains("Revisá", rollback, StringComparison.Ordinal);
    }

    [Fact]
    public void RollbackNuevoEsDropIfExists()
    {
        var parsed = new ParsedScriptObject("VIEW", "dbo", "v_nueva");
        var rollback = ObjectCatalog.BuildRollback("sql-server", parsed, null);

        Assert.Contains("DROP VIEW IF EXISTS dbo.v_nueva;", rollback, StringComparison.Ordinal);
    }

    [Fact]
    public void RollbackTriggerPostgresConTablaDeLaDefinicion()
    {
        var parsed = new ParsedScriptObject("TRIGGER", "public", "trg_x");
        var rollback = ObjectCatalog.BuildRollback(
            "postgresql",
            parsed,
            "CREATE TRIGGER trg_x BEFORE INSERT ON public.ventas FOR EACH ROW EXECUTE FUNCTION fn();");

        Assert.Contains("DROP TRIGGER IF EXISTS public.trg_x ON public.ventas;", rollback, StringComparison.Ordinal);
    }

    [Fact]
    public void RollbackMySqlAntePoneDrop()
    {
        var parsed = new ParsedScriptObject("PROCEDURE", null, "usp_x");
        var rollback = ObjectCatalog.BuildRollback(
            "mysql", parsed, "CREATE PROCEDURE usp_x() BEGIN SELECT 1; END");

        Assert.Contains("DROP PROCEDURE IF EXISTS `usp_x`;", rollback, StringComparison.Ordinal);
        Assert.Contains("CREATE PROCEDURE usp_x()", rollback, StringComparison.Ordinal);
    }
}
