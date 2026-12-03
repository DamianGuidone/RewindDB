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
        IReadOnlyDictionary<string, string>? rollbackLinks = null)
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
        return new ExecutionPlan(root.CheckedScripts().ToArray(), options);
    }
}
