using System.Text.RegularExpressions;

namespace RewindDB.Application.Services;

/// <summary>
/// Prompt versionado y sanitización previa. Ningún dato real ni literal
/// sensible sale del equipo cuando se usa un proveedor remoto.
/// </summary>
public static partial class RollbackPrompt
{
    public const string Version = "rollback-v1";

    public const string Instructions =
        "You are a database migration assistant. Given a SQL script, write ONLY the SQL " +
        "that reverts its effects, in the same dialect. Rules: output raw SQL only, no " +
        "markdown, no explanations. Prefer explicit column lists. If it cannot be reverted, " +
        "output exactly CANNOT_REVERSE. Never include credentials or literal values.";

    [GeneratedRegex(@"--[^\r\n]*|/\*[\s\S]*?\*/")]
    private static partial Regex CommentRegex();

    [GeneratedRegex(@"'(?:''|[^'])*'")]
    private static partial Regex LiteralRegex();

    [GeneratedRegex(@"\s+")]
    private static partial Regex WhitespaceRegex();

    public static string Sanitize(string sql)
    {
        var withoutComments = CommentRegex().Replace(sql, " ");
        var withoutLiterals = LiteralRegex().Replace(withoutComments, "'?'");
        return WhitespaceRegex().Replace(withoutLiterals, " ").Trim();
    }

    public static string Build(string sanitizedSql) => $"{Instructions}\n\nSQL:\n{sanitizedSql}";
}
