using RewindDB.Domain.Entities;

namespace RewindDB.Application.UseCases;

/// <summary>
/// Calcula el plan: aplica enlaces de rollback, reinicia estados y respeta la selección y el orden.
/// </summary>
public sealed class BuildExecutionPlan
{
    public ExecutionPlan Execute(
        ScriptGroup root,
        ExecutionOptions options,
        IReadOnlyDictionary<string, string>? rollbackLinks = null,
        IReadOnlyList<string>? orderedPaths = null)
    {
        if (rollbackLinks is not null)
        {
            foreach (var script in root.AllScripts())
            {
                if (rollbackLinks.TryGetValue(script.RelativePath, out var rollbackPath))
                {
                    script.RollbackPath = rollbackPath;
                    script.RollbackSelected = true;
                }
            }
        }

        root.ResetStatus();
        var checkedScripts = root.CheckedScripts().ToArray();
        if (orderedPaths is { Count: > 0 })
        {
            // UC-35: la secuencia enviada por el cliente (drag & drop) manda;
            // lo no listado conserva el orden de árbol al final (OrderBy es estable).
            var positions = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
            for (var i = 0; i < orderedPaths.Count; i++)
            {
                positions.TryAdd(orderedPaths[i], i);
            }

            checkedScripts = checkedScripts
                .OrderBy(s => positions.TryGetValue(s.RelativePath, out var index) ? index : int.MaxValue)
                .ToArray();
        }

        return new ExecutionPlan(checkedScripts, options);
    }
}
