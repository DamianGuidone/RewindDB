namespace RewindDB.Domain.Entities;

/// <summary>
/// Resultado de una ejecución. Reemplaza los contadores y el log del ExecutionEngine.
/// </summary>
public sealed class ExecutionReport
{
    private readonly List<ScriptResult> _results = [];

    public IReadOnlyList<ScriptResult> Results => _results;
    public int Executed => _results.Count(r => r.Status == ScriptStatus.Success);
    public int Errors => _results.Count(r => r.Status == ScriptStatus.Error);
    public TimeSpan Elapsed { get; set; }
    public bool Success => Errors == 0;

    public void Add(ScriptFile script)
        => _results.Add(new ScriptResult(script.Name, script.Status, script.Elapsed, script.Message));

    public void AddRollback(string name, ScriptStatus status, string? message)
        => _results.Add(new ScriptResult($"rollback:{name}", status, TimeSpan.Zero, message));
}

public sealed record ScriptResult(string Name, ScriptStatus Status, TimeSpan Elapsed, string? Message);
