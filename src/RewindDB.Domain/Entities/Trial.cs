namespace RewindDB.Domain.Entities;

public enum TrialStatus
{
    Open,
    Committed,
    RolledBack
}

/// <summary>
/// Una sesión de prueba: se pueden ejecutar sentencias y ver resultados,
/// y al final se confirman o se descartan con un solo comando.
/// </summary>
public sealed class Trial
{
    public Trial(string id, string providerId, DateTimeOffset startedAt, bool ddlRollbackSafe)
    {
        Id = id;
        ProviderId = providerId;
        StartedAt = startedAt;
        LastActivityAt = startedAt;
        DdlRollbackSafe = ddlRollbackSafe;
    }

    public string Id { get; }
    public string ProviderId { get; }
    public DateTimeOffset StartedAt { get; }
    public DateTimeOffset LastActivityAt { get; private set; }
    public bool DdlRollbackSafe { get; }
    public TrialStatus Status { get; private set; } = TrialStatus.Open;
    public List<string> Warnings { get; } = [];
    public List<TrialStatementResult> Statements { get; } = [];

    public void AddWarning(string message) => Warnings.Add(message);

    /// <summary>Registra actividad para el TTL del servidor (UC-03, Fase 3).</summary>
    public void Touch(DateTimeOffset at) => LastActivityAt = at;

    public void Commit() => Status = TrialStatus.Committed;

    public void Rollback() => Status = TrialStatus.RolledBack;
}

public sealed record TrialStatementResult(
    string Statement,
    TimeSpan Elapsed,
    string? Error,
    IReadOnlyList<object?[]>? Rows = null,
    IReadOnlyList<string>? Columns = null);
