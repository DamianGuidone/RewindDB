using RewindDB.Domain.Entities;

namespace RewindDB.Domain.Ports;

/// <summary>
/// Proveedor de cambios de código. Cada sistema de control de versiones
/// se adapta a este puerto para alimentar el mismo plan de scripts.
/// </summary>
public interface ISourceChangeProvider
{
    string Id { get; }
    string DisplayName { get; }
    Task<IReadOnlyList<SourceChangeSet>> ListAsync(CancellationToken cancellationToken);
    Task<SourceChangeSet> GetAsync(string id, CancellationToken cancellationToken);
}

public interface ISourceProviderResolver
{
    IReadOnlyList<ISourceChangeProvider> All { get; }
    ISourceChangeProvider Get(string id);
}
