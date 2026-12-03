using RewindDB.Domain.Ports;
using RewindDB.Infrastructure.Sources.Azure;
using RewindDB.Infrastructure.Sources.GitHub;
using RewindDB.Infrastructure.Sources.GitLab;
using RewindDB.Infrastructure.Sources.Local;

namespace RewindDB.Infrastructure.Sources;

/// <summary>
/// Registro de sistemas de origen. Agregar GitHub/GitLab/local git = registrar acá.
/// </summary>
public sealed class SourceProviderRegistry : ISourceProviderResolver
{
    private readonly IReadOnlyDictionary<string, ISourceChangeProvider> _providers;

    public SourceProviderRegistry(IEnumerable<ISourceChangeProvider> providers)
    {
        _providers = providers.ToDictionary(p => p.Id, StringComparer.OrdinalIgnoreCase);
    }

    public static SourceProviderRegistry CreateDefault(HttpClient? httpClient = null) =>
        new(new ISourceChangeProvider[]
        {
            new AzureShelvesetProvider(httpClient: httpClient),
            new GitHubBranchProvider(),
            new GitHubPullRequestProvider(),
            new AzureGitPullRequestProvider(httpClient: httpClient),
            new GitLabMergeRequestProvider(httpClient: httpClient),
            new LocalGitProvider()
        });

    public IReadOnlyList<ISourceChangeProvider> All => _providers.Values.ToArray();

    public ISourceChangeProvider Get(string id) =>
        _providers.TryGetValue(id, out var provider)
            ? provider
            : throw new ArgumentException($"Origen no soportado: {id}", nameof(id));
}
