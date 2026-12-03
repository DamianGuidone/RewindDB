using RewindDB.Domain.Ports;

namespace RewindDB.Infrastructure.Ai;

public sealed class RollbackGeneratorResolver : IRollbackGeneratorResolver
{
    private readonly IReadOnlyDictionary<string, IRollbackGenerator> _generators;

    public RollbackGeneratorResolver(IEnumerable<IRollbackGenerator> generators)
    {
        _generators = generators.ToDictionary(g => g.Id, StringComparer.OrdinalIgnoreCase);
    }

    public static RollbackGeneratorResolver CreateDefault(HttpClient? httpClient = null) =>
        new(new IRollbackGenerator[]
        {
            new OllamaRollbackGenerator(httpClient),
            new GeminiRollbackGenerator(httpClient)
        });

    public IReadOnlyList<IRollbackGenerator> All => _generators.Values.ToArray();

    public IRollbackGenerator Get(string id) =>
        _generators.TryGetValue(id, out var generator)
            ? generator
            : throw new ArgumentException($"Proveedor de IA desconocido: {id}", nameof(id));
}
