using System.Text.RegularExpressions;
using RewindDB.Domain.Entities;

namespace RewindDB.Application.Services;

/// <summary>
/// Clasificación mínima para avisar al usuario antes de ejecutar DDL en motores
/// donde no se puede tirar atrás. Es una heurística de aviso, no un parser.
/// </summary>
public static partial class SqlScriptClassifier
{
    [GeneratedRegex(@"^\s*(CREATE|ALTER|DROP|TRUNCATE|RENAME)\b", RegexOptions.IgnoreCase | RegexOptions.Multiline | RegexOptions.CultureInvariant)]
    private static partial Regex DdlRegex();

    [GeneratedRegex(@"^\s*(SELECT|WITH|EXPLAIN|SHOW|PRAGMA)\b", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex ReadRegex();

    [GeneratedRegex(@"^\s*(INSERT|UPDATE|DELETE|MERGE|UPSERT)\b", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex WriteRegex();

    public static bool ContainsDdl(string script) => DdlRegex().IsMatch(script);

    public static bool IsReadOnly(string statement) => ReadRegex().IsMatch(statement);

    public static ImpactCategory CategoryOf(string statement)
    {
        if (DdlRegex().IsMatch(statement)) return ImpactCategory.Ddl;
        if (ReadRegex().IsMatch(statement)) return ImpactCategory.Read;
        if (WriteRegex().IsMatch(statement)) return ImpactCategory.Write;
        return ImpactCategory.Other;
    }
}
