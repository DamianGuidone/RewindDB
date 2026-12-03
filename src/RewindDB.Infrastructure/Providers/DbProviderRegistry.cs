using RewindDB.Domain.Ports;

namespace RewindDB.Infrastructure.Providers;

/// <summary>
/// Registro de motores soportados. Agregar un motor = implementar IDbProvider y registrarlo acá.
/// </summary>
public sealed class DbProviderRegistry : IDbProviderResolver
{
    private readonly IReadOnlyDictionary<string, IDbProvider> _providers;

    public DbProviderRegistry(IEnumerable<IDbProvider> providers)
    {
        _providers = providers.ToDictionary(p => p.Id, StringComparer.OrdinalIgnoreCase);
    }

    public static DbProviderRegistry CreateDefault() => new(new IDbProvider[]
    {
        new PostgresProvider(),
        new SqlServerProvider(),
        new SqliteProvider(),
        new MySqlProvider(),
        new MySqlProvider(mariaDb: true),
        new OracleProvider(),
        new DuckDbProvider(),
        new CockroachProvider(),
        new FirebirdProvider()
    });

    public IReadOnlyList<IDbProvider> All => _providers.Values.ToArray();

    public IDbProvider Get(string id) =>
        _providers.TryGetValue(id, out var provider)
            ? provider
            : throw new ArgumentException($"Motor no soportado: {id}", nameof(id));
}
