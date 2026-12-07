using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Infrastructure.Sources.GitHub;

/// <summary>
/// Convierte la diferencia entre dos ramas de GitHub en cambios del dominio.
/// La rama base y el repositorio se configuran por parámetro o variable de entorno.
/// </summary>
public sealed class GitHubBranchProvider : ISourceChangeProvider
{
    private readonly IGitHubGateway _gateway;
    private readonly string? _owner;
    private readonly string? _repository;
    private readonly string? _baseRef;

    public GitHubBranchProvider(
        IGitHubGateway? gateway = null,
        string? owner = null,
        string? repository = null,
        string? baseRef = null,
        string? token = null)
    {
        _gateway = gateway ?? new OctokitGitHubGateway(
            token ?? Environment.GetEnvironmentVariable("REWINDDB_GITHUB_TOKEN"));
        _owner = owner;
        _repository = repository;
        _baseRef = baseRef;
    }

    public string Id => "github-branch";
    public string DisplayName => "GitHub (rama vs base)";

    public async Task<IReadOnlyList<SourceChangeSet>> ListAsync(CancellationToken cancellationToken)
    {
        var (owner, repository, _) = Settings();
        var branches = await _gateway.ListBranchesAsync(owner, repository, cancellationToken);
        return branches.Select(b => new SourceChangeSet(b, b, Id, [])).ToArray();
    }

    public async Task<SourceChangeSet> GetAsync(string id, CancellationToken cancellationToken)
    {
        var (owner, repository, baseRef) = Settings();
        var reference = baseRef ?? "main";
        var files = await _gateway.CompareAsync(owner, repository, reference, id, cancellationToken);

        var origin = $"{Id}:{owner}/{repository}@{reference}...{id}";
        var changes = new List<SourceChange>();

        foreach (var file in files)
        {
            if (!file.Path.EndsWith(".sql", StringComparison.OrdinalIgnoreCase))
                continue;

            var kind = ParseKind(file.Status);
            var content = kind == SourceChangeKind.Removed
                ? string.Empty
                : await _gateway.GetContentAsync(owner, repository, file.Path, id, cancellationToken);

            changes.Add(new SourceChange(file.Path, content, kind, origin));
        }

        return new SourceChangeSet(id, id, origin, changes);
    }

    private (string Owner, string Repository, string? BaseRef) Settings() =>
        (
            _owner ?? Environment.GetEnvironmentVariable("REWINDDB_GITHUB_OWNER")
                ?? throw new InvalidOperationException("Falta REWINDDB_GITHUB_OWNER (o --owner)"),
            _repository ?? Environment.GetEnvironmentVariable("REWINDDB_GITHUB_REPO")
                ?? throw new InvalidOperationException("Falta REWINDDB_GITHUB_REPO (o --repo)"),
            _baseRef ?? Environment.GetEnvironmentVariable("REWINDDB_GITHUB_BASE")
        );

    private static SourceChangeKind ParseKind(string? value) => value?.ToLowerInvariant() switch
    {
        "added" => SourceChangeKind.Added,
        "removed" => SourceChangeKind.Removed,
        "renamed" => SourceChangeKind.Renamed,
        _ => SourceChangeKind.Modified
    };
}
