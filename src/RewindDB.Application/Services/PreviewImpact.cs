using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Application.Services;

/// <summary>
/// Analiza el impacto de un plan antes de aplicarlo: DDL no reversible,
/// escrituras sin WHERE y estimación de filas por COUNT(*).
/// No ejecuta ninguna escritura; si la estimación falla, avisa pero no bloquea.
/// </summary>
public sealed class PreviewImpact(
    IDbProvider provider,
    IScriptRepository scripts,
    ITextLocalizer text)
{
    public async Task<ImpactReport> ExecuteAsync(
        ConnectionProfile profile,
        string database,
        IReadOnlyList<ScriptFile> plan,
        CancellationToken cancellationToken)
    {
        await using var session = await provider.OpenAsync(profile, database, cancellationToken);
        var items = new List<ImpactItem>();

        foreach (var script in plan)
        {
            var content = await scripts.ReadAsync(script, cancellationToken);

            foreach (var statement in provider.SplitStatements(content))
            {
                if (string.IsNullOrWhiteSpace(statement))
                    continue;

                var category = SqlScriptClassifier.CategoryOf(statement);
                var warnings = new List<string>();
                var reversible = true;

                if (category == ImpactCategory.Ddl)
                {
                    reversible = provider.Capabilities.SupportsTransactionalDdl;
                    if (!reversible)
                        warnings.Add(text.Get("Impact_DdlNotReversible"));
                }

                if (category == ImpactCategory.Write && !CountRewrite.HasWhere(statement))
                    warnings.Add(text.Get("Impact_NoWhere"));

                long? estimatedRows = null;
                var countSql = CountRewrite.TryBuild(statement);
                if (countSql is not null)
                {
                    try
                    {
                        var rows = await session.QueryAsync(countSql, cancellationToken);
                        if (rows.Count > 0 && long.TryParse(rows[0][0]?.ToString(), out var value))
                            estimatedRows = value;
                    }
                    catch
                    {
                        // Una estimación fallida no impide mostrar el resto del preview.
                    }
                }

                items.Add(new ImpactItem(
                    script.Name, statement, category, reversible, estimatedRows, warnings));
            }
        }

        return new ImpactReport(items, []);
    }
}
