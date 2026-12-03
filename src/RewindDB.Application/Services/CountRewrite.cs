using System.Text.RegularExpressions;

namespace RewindDB.Application.Services;

/// <summary>
/// Convierte un DELETE/UPDATE en un SELECT COUNT(*) para estimar filas
/// afectadas sin modificar datos. Es una heurística conservadora: si no
/// puede derivarse, devuelve null y el preview sigue sin interrumpirse.
/// </summary>
public static partial class CountRewrite
{
    [GeneratedRegex(@"^\s*(DELETE\s+FROM\s+|UPDATE\s+)(?<table>[^\s;]+)", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex WriteRegex();

    [GeneratedRegex(@"\bWHERE\b", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex WhereRegex();

    public static bool HasWhere(string statement) => WhereRegex().IsMatch(statement);

    public static string? TryBuild(string statement)
    {
        var match = WriteRegex().Match(statement);
        if (!match.Success)
            return null;

        var whereIndex = statement.IndexOf(" WHERE ", StringComparison.OrdinalIgnoreCase);
        var where = whereIndex >= 0 ? statement.Trim()[whereIndex..].TrimStart() : string.Empty;
        return $"SELECT COUNT(*) FROM {match.Groups["table"].Value} {where}".Trim();
    }
}
