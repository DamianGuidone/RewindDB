namespace RewindDB.Domain.Entities;

/// <summary>
/// Plan calculado antes de ejecutar. Reúne el orden y las decisiones que antes
/// estaban dispersas en CONFIG y ExecutionEngine.
/// </summary>
public sealed class ExecutionPlan
{
    public ExecutionPlan(IReadOnlyList<ScriptFile> scripts, ExecutionOptions options)
    {
        Scripts = scripts;
        Options = options;
    }

    public IReadOnlyList<ScriptFile> Scripts { get; }
    public ExecutionOptions Options { get; }

    public IReadOnlyList<ScriptFile> RollbackOrder() =>
        Scripts
            .Where(s => s.Status == ScriptStatus.Success && s.RollbackSelected && s.RollbackPath is not null)
            .Reverse()
            .ToArray();
}

public sealed record ExecutionOptions(
    bool CommitPerScript = true,
    bool StopOnFirstError = false,
    bool RollbackSuccessfulOnFailure = true,
    bool DryRun = false);
