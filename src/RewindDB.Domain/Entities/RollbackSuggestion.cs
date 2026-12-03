namespace RewindDB.Domain.Entities;

/// <summary>
/// Rollback propuesto por un modelo. Nunca se aplica automáticamente:
/// debe pasar revisión humana antes de entrar al plan.
/// </summary>
public sealed record RollbackSuggestion(
    string Sql,
    string ProviderId,
    string Model,
    IReadOnlyList<string> Notes)
{
    public bool IsVerified => false;

    public bool CannotReverse =>
        Sql.Contains("CANNOT_REVERSE", StringComparison.OrdinalIgnoreCase);
}
