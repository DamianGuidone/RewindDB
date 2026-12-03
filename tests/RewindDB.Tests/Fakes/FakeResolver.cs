using RewindDB.Domain.Ports;

namespace RewindDB.Tests.Fakes;

public sealed class FakeResolver : IDbProviderResolver
{
    private readonly IDbProvider _provider;

    public FakeResolver(IDbProvider provider) => _provider = provider;

    public IReadOnlyList<IDbProvider> All => [_provider];

    public IDbProvider Get(string id) =>
        string.Equals(id, _provider.Id, StringComparison.OrdinalIgnoreCase)
            ? _provider
            : throw new ArgumentException($"Motor no soportado: {id}", nameof(id));
}
