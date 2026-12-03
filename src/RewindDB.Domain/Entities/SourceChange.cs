namespace RewindDB.Domain.Entities;

public enum SourceChangeKind
{
    Added,
    Modified,
    Removed,
    Renamed
}

/// <summary>
/// Un archivo cambiado en un sistema de origen (shelveset, rama, commit, PR).
/// El dominio no sabe de dónde viene; sólo qué archivo es y qué pasó con él.
/// </summary>
public sealed record SourceChange(
    string Path,
    string Content,
    SourceChangeKind Kind,
    string Origin);

/// <summary>
/// Conjunto de cambios de una unidad de origen, con su identificador y etiqueta.
/// </summary>
public sealed class SourceChangeSet
{
    public SourceChangeSet(string id, string name, string origin, IEnumerable<SourceChange> changes)
    {
        Id = id;
        Name = name;
        Origin = origin;
        Changes = changes.ToArray();
    }

    public string Id { get; }
    public string Name { get; }
    public string Origin { get; }
    public IReadOnlyList<SourceChange> Changes { get; }

    public IReadOnlyList<SourceChange> SqlChanges() =>
        Changes
            .Where(c => c.Kind != SourceChangeKind.Removed &&
                        c.Path.EndsWith(".sql", StringComparison.OrdinalIgnoreCase))
            .ToArray();
}
