using System.Text;
using System.Text.RegularExpressions;

namespace RewindDB.Infrastructure.Providers;

/// <summary>
/// Separadores de sentencias por motor. Es responsabilidad del proveedor, nunca del dominio.
/// </summary>
public static partial class StatementSplitter
{
    [GeneratedRegex(@"^\s*GO\s*(?:--.*)?$", RegexOptions.IgnoreCase | RegexOptions.Multiline | RegexOptions.CultureInvariant)]
    private static partial Regex GoRegex();

    public static IReadOnlyList<string> SplitOnGo(string script)
    {
        var result = new List<string>();
        var current = new StringBuilder();

        foreach (var line in script.Split('\n'))
        {
            if (GoRegex().IsMatch(line))
            {
                AddIfNotEmpty(result, current);
                continue;
            }
            current.AppendLine(line.TrimEnd('\r'));
        }

        AddIfNotEmpty(result, current);
        return result;
    }

    public static IReadOnlyList<string> SplitOnSemicolon(string script)
    {
        var result = new List<string>();
        var current = new StringBuilder();
        var inSingleQuote = false;
        var inDoubleQuote = false;
        var inLineComment = false;
        var inBlockComment = false;
        var dollarTag = string.Empty;

        for (var i = 0; i < script.Length; i++)
        {
            var c = script[i];
            var next = i + 1 < script.Length ? script[i + 1] : '\0';

            if (inLineComment)
            {
                current.Append(c);
                if (c == '\n') inLineComment = false;
                continue;
            }

            if (inBlockComment)
            {
                current.Append(c);
                if (c == '*' && next == '/')
                {
                    current.Append(next);
                    i++;
                    inBlockComment = false;
                }
                continue;
            }

            if (dollarTag.Length > 0)
            {
                current.Append(c);
                if (script.AsSpan(i).StartsWith(dollarTag, StringComparison.Ordinal))
                {
                    current.Append(dollarTag.AsSpan(1));
                    i += dollarTag.Length - 1;
                    dollarTag = string.Empty;
                }
                continue;
            }

            if (inSingleQuote)
            {
                current.Append(c);
                if (c == '\'' && next == '\'') { current.Append(next); i++; }
                else if (c == '\'') inSingleQuote = false;
                continue;
            }

            if (inDoubleQuote)
            {
                current.Append(c);
                if (c == '"' && next == '"') { current.Append(next); i++; }
                else if (c == '"') inDoubleQuote = false;
                continue;
            }

            if (c == '-' && next == '-') { inLineComment = true; current.Append(c).Append(next); i++; continue; }
            if (c == '/' && next == '*') { inBlockComment = true; current.Append(c).Append(next); i++; continue; }
            if (c == '\'') { inSingleQuote = true; current.Append(c); continue; }
            if (c == '"') { inDoubleQuote = true; current.Append(c); continue; }

            if (c == '$')
            {
                var closing = script.IndexOf('$', i + 1);
                if (closing > i && closing - i <= 64)
                {
                    dollarTag = script[i..(closing + 1)];
                    current.Append(dollarTag);
                    i = closing;
                    continue;
                }
            }

            if (c == ';')
            {
                AddIfNotEmpty(result, current);
                continue;
            }

            current.Append(c);
        }

        AddIfNotEmpty(result, current);
        return result;
    }

    /// <summary>MySQL/MariaDB: respeta DELIMITER para procedimientos almacenados.</summary>
    public static IReadOnlyList<string> SplitOnDelimiter(string script)
    {
        var result = new List<string>();
        var current = new StringBuilder();
        var delimiter = ";";

        foreach (var rawLine in script.Split('\n'))
        {
            var line = rawLine.TrimEnd('\r');
            var trimmed = line.Trim();

            if (trimmed.StartsWith("DELIMITER ", StringComparison.OrdinalIgnoreCase))
            {
                delimiter = trimmed["DELIMITER ".Length..].Trim();
                continue;
            }

            current.AppendLine(line);

            if (delimiter.Length > 0 && trimmed.EndsWith(delimiter, StringComparison.Ordinal))
                AddIfNotEmpty(result, current);
        }

        AddIfNotEmpty(result, current);
        return result;
    }

    /// <summary>Oracle: bloques PL/SQL terminados por '/' y sentencias simples por ';'.</summary>
    public static IReadOnlyList<string> SplitOracle(string script)
    {
        var result = new List<string>();
        var current = new StringBuilder();

        foreach (var rawLine in script.Split('\n'))
        {
            var line = rawLine.TrimEnd('\r');
            if (line.Trim() == "/")
            {
                AddOracleBlock(result, current, terminatedBySlash: true);
                continue;
            }
            current.AppendLine(line);
        }

        AddOracleBlock(result, current, terminatedBySlash: false);
        return result;
    }

    private static void AddOracleBlock(List<string> target, StringBuilder buffer, bool terminatedBySlash)
    {
        var block = buffer.ToString().Trim();
        if (block.Length == 0)
        {
            buffer.Clear();
            return;
        }

        // Un bloque cerrado con '/' se entrega entero: sus ';' son internos.
        if (terminatedBySlash && IsPlSqlBlock(block))
            target.Add(block);
        else
            target.AddRange(SplitOnSemicolon(block));

        buffer.Clear();
    }

    private static bool IsPlSqlBlock(string block) =>
        PlSqlBlockRegex().IsMatch(block);

    [GeneratedRegex(
        @"^\s*(CREATE\s+(OR\s+REPLACE\s+)?(PROCEDURE|FUNCTION|PACKAGE|TRIGGER|TYPE)|DECLARE|BEGIN)",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex PlSqlBlockRegex();

    private static void AddIfNotEmpty(List<string> target, StringBuilder buffer)
    {
        var statement = buffer.ToString().Trim();
        if (statement.Length > 0)
            target.Add(statement);
        buffer.Clear();
    }
}
