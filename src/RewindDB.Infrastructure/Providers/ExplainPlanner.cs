namespace RewindDB.Infrastructure.Providers;

/// <summary>
/// UC-31: consulta de plan de ejecución por motor. Nunca ejecuta la sentencia
/// del usuario: sólo la envuelve en el mecanismo de cada motor.
/// </summary>
public sealed record ExplainPlanQuery(
    string Format,
    IReadOnlyList<string> PrefixQueries,
    string MainQuery,
    IReadOnlyList<string> SuffixQueries);

public static class ExplainPlanner
{
    /// <summary>Sólo SELECT/WITH (tras comentarios) admiten plan sin ejecutar.</summary>
    public static bool IsReadOnlyStatement(string statement)
    {
        var text = statement.Trim();
        while (true)
        {
            if (text.StartsWith("--", StringComparison.Ordinal))
            {
                var newline = text.IndexOf('\n');
                if (newline < 0) return false;
                text = text[(newline + 1)..].TrimStart();
                continue;
            }

            if (text.StartsWith("/*", StringComparison.Ordinal))
            {
                var end = text.IndexOf("*/", StringComparison.Ordinal);
                if (end < 0) return false;
                text = text[(end + 2)..].TrimStart();
                continue;
            }

            break;
        }

        return StartsWithKeyword(text, "SELECT") || StartsWithKeyword(text, "WITH");
    }

    /// <summary>Consulta de plan para el motor, o null si no está soportado.</summary>
    public static ExplainPlanQuery? Build(string providerId, string statement)
    {
        var clean = statement.Trim().TrimEnd(';').Trim();
        return providerId.ToLowerInvariant() switch
        {
            "postgresql" or "cockroachdb" or "duckdb" => new ExplainPlanQuery(
                "json", [], $"EXPLAIN (FORMAT JSON) {clean}", []),
            "mysql" or "mariadb" => new ExplainPlanQuery(
                "json", [], $"EXPLAIN FORMAT=JSON {clean}", []),
            "sqlite" => new ExplainPlanQuery(
                "text", [], $"EXPLAIN QUERY PLAN {clean}", []),
            "sql-server" => new ExplainPlanQuery(
                "xml",
                ["SET SHOWPLAN_XML ON"],
                clean,
                ["SET SHOWPLAN_XML OFF"]),
            _ => null,
        };
    }

    private static bool StartsWithKeyword(string text, string keyword) =>
        text.StartsWith(keyword, StringComparison.OrdinalIgnoreCase)
        && (text.Length == keyword.Length || !char.IsLetterOrDigit(text[keyword.Length]));
}
