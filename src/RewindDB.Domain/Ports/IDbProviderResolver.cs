namespace RewindDB.Domain.Ports;

/// <summary>
/// Resolución de motores por identificador. La implementación vive en Infrastructure.
/// </summary>
public interface IDbProviderResolver
{
    IReadOnlyList<IDbProvider> All { get; }
    IDbProvider Get(string id);
}
