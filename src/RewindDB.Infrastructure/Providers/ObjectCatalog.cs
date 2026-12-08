using System.Text.RegularExpressions;
using RewindDB.Domain.Entities;

namespace RewindDB.Infrastructure.Providers;

/// <summary>
/// UC-30: detecta el objeto de un script, arma la consulta de catálogo para
/// traer su definición vigente y deriva el rollback determinista. Todo puro
/// (sin abrir conexión) para poder testearlo sin una BD real.
/// </summary>
public static partial class ObjectCatalog
{
    private static readonly string[] Relational =
        ["sql-server", "postgresql", "cockroachdb", "mysql", "mariadb", "sqlite"];

    // CREATE [OR ALTER|OR REPLACE] (PROCEDURE|PROC|FUNCTION|TRIGGER|VIEW) [IF NOT EXISTS] [schema.]name
    [GeneratedRegex(
        @"\b(?:CREATE\s+(?:OR\s+(?:ALTER|REPLACE)\s+)?|ALTER\s+)" +
        @"(?<type>PROCEDURE|PROC|FUNCTION|TRIGGER|VIEW)\s+" +
        @"(?:IF\s+NOT\s+EXISTS\s+)?" +
        @"(?<first>[A-Za-z_][\w$]*|\[[^\]]+\]|""[^""]+""|`[^`]+`)" +
        @"(?:\s*\.\s*(?<second>[A-Za-z_][\w$]*|\[[^\]]+\]|""[^""]+""|`[^`]+`))?",
        RegexOptions.IgnoreCase | RegexOptions.Compiled)]
    private static partial Regex ObjectPattern();

    [GeneratedRegex(
        @"^\s*CREATE\s+(?:OR\s+(?:ALTER|REPLACE)\s+)?(?<type>PROCEDURE|FUNCTION|VIEW)\b",
        RegexOptions.IgnoreCase | RegexOptions.Compiled)]
    private static partial Regex CreateOrAlterPattern();

    [GeneratedRegex(
        @"\bON\s+(?<table>(?:""[^\]]+""|""[^""]+""|[A-Za-z_][\w$]*)(?:\s*\.\s*(?:""[^\]]+""|""[^""]+""|[A-Za-z_][\w$]*))?)",
        RegexOptions.IgnoreCase | RegexOptions.Compiled)]
    private static partial Regex TriggerTablePattern();

    /// <summary>Primer objeto CREATE/ALTER detectado en el script, si hay.</summary>
    public static ParsedScriptObject? Parse(string script)
    {
        if (string.IsNullOrWhiteSpace(script)) return null;
        var match = ObjectPattern().Match(script);
        if (!match.Success) return null;

        var type = match.Groups["type"].Value.ToUpperInvariant();
        if (type == "PROC") type = "PROCEDURE";
        var first = CleanIdentifier(match.Groups["first"].Value);
        var second = match.Groups["second"].Success
            ? CleanIdentifier(match.Groups["second"].Value)
            : null;
        return second is null
            ? new ParsedScriptObject(type, null, first)
            : new ParsedScriptObject(type, first, second);
    }

    /// <summary>Consulta de catálogo (sólo lectura) o null si el motor/tipo no está soportado.</summary>
    public static string? BuildDefinitionQuery(string providerId, ParsedScriptObject parsed)
    {
        var id = providerId.ToLowerInvariant();
        var schema = EscapeLiteral(parsed.Schema ?? DefaultSchema(id));
        var name = EscapeLiteral(parsed.Name);
        return (id, parsed.ObjectType) switch
        {
            ("sql-server", _) =>
                "SELECT m.definition FROM sys.sql_modules m " +
                "INNER JOIN sys.objects o ON o.object_id = m.object_id " +
                "INNER JOIN sys.schemas s ON s.schema_id = o.schema_id " +
                $"WHERE o.name = {name} AND s.name = {schema}",
            ("postgresql" or "cockroachdb", "FUNCTION" or "PROCEDURE") =>
                "SELECT pg_get_functiondef(p.oid) FROM pg_proc p " +
                $"INNER JOIN pg_namespace n ON n.oid = p.pronamespace " +
                $"WHERE p.proname = {name} AND n.nspname = {schema} LIMIT 1",
            ("postgresql" or "cockroachdb", "VIEW") =>
                "SELECT pg_get_viewdef(c.oid, true) FROM pg_class c " +
                $"INNER JOIN pg_namespace n ON n.oid = c.relnamespace " +
                $"WHERE c.relname = {name} AND n.nspname = {schema} AND c.relkind = 'v'",
            ("postgresql" or "cockroachdb", "TRIGGER") =>
                "SELECT pg_get_triggerdef(t.oid) FROM pg_trigger t " +
                "INNER JOIN pg_class c ON c.oid = t.tgrelid " +
                $"INNER JOIN pg_namespace n ON n.oid = c.relnamespace " +
                $"WHERE t.tgname = {name} AND n.nspname = {schema} AND NOT t.tgisinternal LIMIT 1",
            ("mysql" or "mariadb", "PROCEDURE") => $"SHOW CREATE PROCEDURE {parsed.Name}",
            ("mysql" or "mariadb", "FUNCTION") => $"SHOW CREATE FUNCTION {parsed.Name}",
            ("mysql" or "mariadb", "VIEW") => $"SHOW CREATE VIEW {parsed.Name}",
            ("sqlite", "VIEW" or "TRIGGER") =>
                $"SELECT sql FROM sqlite_master WHERE name = {name} AND type IN ('view', 'trigger') LIMIT 1",
            _ => null,
        };
    }

    /// <summary>Definición completa (con encabezado CREATE) desde la primera fila, o null si no existe.</summary>
    public static string? ComposeDefinition(
        string providerId, ParsedScriptObject parsed, IReadOnlyList<object?[]> rows)
    {
        if (rows.Count == 0) return null;
        var id = providerId.ToLowerInvariant();
        var row = rows[0];
        var cell = id switch
        {
            "mysql" or "mariadb" => parsed.ObjectType == "VIEW"
                ? Cell(row, 1)
                : Cell(row, 2),
            _ => Cell(row, 0),
        };
        if (string.IsNullOrWhiteSpace(cell)) return null;
        var definition = cell.Trim();
        if ((id is "postgresql" or "cockroachdb") && parsed.ObjectType == "VIEW")
        {
            definition = $"CREATE VIEW {Qualified(parsed, id)} AS\n{definition}";
        }

        return EnsureTerminated(definition);
    }

    /// <summary>
    /// Rollback determinista: con definición vigente la recrea de forma
    /// idempotente; sin ella (objeto nuevo) lo elimina si existe.
    /// </summary>
    public static string BuildRollback(
        string providerId, ParsedScriptObject parsed, string? existingDefinition)
    {
        var id = providerId.ToLowerInvariant();
        const string header =
            "-- Rollback generado por RewindDB desde la definición vigente en la BD.\n" +
            "-- Revisá y ajustá antes de aplicar.\n\n";
        var qualified = Qualified(parsed, id);
        var drop = DropStatement(id, parsed, qualified);

        if (string.IsNullOrWhiteSpace(existingDefinition))
        {
            var note = id is "postgresql" or "cockroachdb" && parsed.ObjectType == "FUNCTION"
                ? "-- Nota: DROP FUNCTION puede necesitar la firma (argumentos) del objeto.\n\n"
                : string.Empty;
            return header + note + drop;
        }

        var definition = existingDefinition.Trim();
        return (id, parsed.ObjectType) switch
        {
            ("sql-server", "TRIGGER") => header + drop + "\n" + EnsureTerminated(definition),
            ("sql-server", _) => header + ToCreateOrAlter(definition),
            ("postgresql" or "cockroachdb", "VIEW") =>
                header + CreateOrAlterPattern().Replace(
                    definition, "CREATE OR REPLACE VIEW", 1),
            ("postgresql" or "cockroachdb", "TRIGGER") =>
                header + PostgresTriggerDrop(parsed, qualified, definition) + "\n" + definition,
            ("mysql" or "mariadb", _) => header + drop + "\n" + EnsureTerminated(definition),
            ("sqlite", _) => header + drop + "\n" + EnsureTerminated(definition),
            _ => header + EnsureTerminated(definition),
        };
    }

    private static string DropStatement(string id, ParsedScriptObject parsed, string qualified)
    {
        return id switch
        {
            "mysql" or "mariadb" => $"DROP {parsed.ObjectType} IF EXISTS `{parsed.Name}`;",
            "sqlite" => $"DROP {parsed.ObjectType} IF EXISTS {parsed.Name};",
            "postgresql" or "cockroachdb" when parsed.ObjectType == "TRIGGER" =>
                // Sin la tabla el DROP TRIGGER de Postgres no resuelve; el HEADER lo advierte.
                $"DROP TRIGGER IF EXISTS {qualified} ON <tabla>;",
            _ => $"DROP {parsed.ObjectType} IF EXISTS {qualified};",
        };
    }

    private static string PostgresTriggerDrop(
        ParsedScriptObject parsed, string qualified, string definition)
    {
        var match = TriggerTablePattern().Match(definition);
        if (!match.Success)
        {
            return "-- DROP TRIGGER: ajustá la tabla manualmente antes de aplicar.";
        }

        var table = Regex.Replace(match.Groups["table"].Value.Trim(), @"\s*\.\s*", ".");
        return $"DROP TRIGGER IF EXISTS {qualified} ON {table};";
    }

    private static string ToCreateOrAlter(string definition) =>
        CreateOrAlterPattern().Replace(definition, "CREATE OR ALTER ${type}", 1);

    private static string Qualified(ParsedScriptObject parsed, string id)
    {
        var schema = parsed.Schema ?? DefaultSchema(id);
        return id switch
        {
            "mysql" or "mariadb" => $"`{parsed.Name}`",
            "sqlite" => parsed.Name,
            _ => string.IsNullOrEmpty(schema) ? parsed.Name : $"{schema}.{parsed.Name}",
        };
    }

    private static string DefaultSchema(string providerId) => providerId switch
    {
        "sql-server" => "dbo",
        "postgresql" or "cockroachdb" => "public",
        _ => string.Empty,
    };

    private static string EscapeLiteral(string value) =>
        "'" + value.Replace("'", "''", StringComparison.Ordinal) + "'";

    private static string CleanIdentifier(string raw) =>
        raw.Trim().Trim('[', ']', '"', '`').Trim();

    private static string? Cell(object?[] row, int index) =>
        index < row.Length ? row[index]?.ToString() : null;

    private static string EnsureTerminated(string sql)
    {
        var trimmed = sql.TrimEnd();
        return trimmed.EndsWith(';') || trimmed.EndsWith('/')
            ? trimmed
            : trimmed + ";";
    }

    /// <summary>Motores con catálogo implementado en esta UC.</summary>
    public static bool IsSupportedProvider(string providerId) =>
        Relational.Contains(providerId.ToLowerInvariant());
}
