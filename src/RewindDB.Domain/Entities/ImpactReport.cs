namespace RewindDB.Domain.Entities;

public enum ImpactCategory
{
    Ddl,
    Read,
    Write,
    Other
}

/// <summary>
/// Impacto estimado de una sentencia antes de aplicarla.
/// </summary>
public sealed record ImpactItem(
    string ScriptName,
    string Statement,
    ImpactCategory Category,
    bool Reversible,
    long? EstimatedRows,
    IReadOnlyList<string> Warnings);

public sealed record ImpactReport(
    IReadOnlyList<ImpactItem> Items,
    IReadOnlyList<string> Warnings)
{
    public int TotalWarnings => Warnings.Count + Items.Sum(item => item.Warnings.Count);

    public IReadOnlyList<ImpactItem> NonReadOperations() =>
        Items.Where(item => item.Category != ImpactCategory.Read).ToArray();
}
