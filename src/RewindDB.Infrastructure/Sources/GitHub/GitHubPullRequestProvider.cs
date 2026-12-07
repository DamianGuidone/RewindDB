using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Infrastructure.Sources.GitHub;

/// <summary>
/// Convierte los archivos de un Pull Request de GitHub en cambios del dominio.
/// </summary>
public sealed class GitHubPullRequestProvider : ISourceChangeProvider
{
    private readonly IGitHubGateway _gateway;
    private readonly string? _owner;
    private readonly string? _repository;

    public GitHubPullRequestProvider(IGitHubGateway? gateway = null, string? owner = null, string? repository = null, string? token = null)
    {
        _gateway = gateway ?? new OctokitGitHubGateway(
            token ?? Environment.GetEnvironmentVariable("REWINDDB_GITHUB_TOKEN"));
        _owner = owner;
        _repository = repository;
    }

    public string Id => "github-pr";
    public string DisplayName => "GitHub (Pull Request)";

    public async Task<IReadOnlyList<SourceChangeSet>> ListAsync(CancellationToken cancellationToken)
    {
        var (owner, repository) = Settings();
        var numbers = await _gateway.ListPullRequestsAsync(owner, repository, cancellationToken);
        return numbers.Select(n => new SourceChangeSet(n, $"PR #{n}", Id, [])).ToArray();
    }

    public async Task<SourceChangeSet> GetAsync(string id, CancellationToken cancellationToken)
    {
        var (owner, repository) = Settings();
        var number = int.Parse(id);
        var files = await _gateway.GetPullRequestFilesAsync(owner, repository, number, cancellationToken);
        var headSha = await _gateway.GetPullRequestHeadShaAsync(owner, repository, number, cancellationToken);

        var origin = $"{Id}:{owner}/{repository}#{number}";
        var changes = new List<SourceChange>();

        foreach (var file in files)
        {
            if (!file.Path.EndsWith(".sql", StringComparison.OrdinalIgnoreCase))
                continue;

            var kind = file.Status.ToLowerInvariant() switch
            {
                "added" => SourceChangeKind.Added,
                "removed" => SourceChangeKind.Removed,
                "renamed" => SourceChangeKind.Renamed,
                _ => SourceChangeKind.Modified
            };

            var content = kind == SourceChangeKind.Removed
                ? string.Empty
                : await _gateway.GetContentAsync(owner, repository, file.Path, headSha, cancellationToken);

            changes.Add(new SourceChange(file.Path, content, kind, origin));
        }

        return new SourceChangeSet(id, $"PR #{number}", origin, changes);
    }

    private (string Owner, string Repository) Settings() =>
        (
            _owner ?? Environment.GetEnvironmentVariable("REWINDDB_GITHUB_OWNER")
                ?? throw new InvalidOperationException("Falta REWINDDB_GITHUB_OWNER (o --owner)"),
            _repository ?? Environment.GetEnvironmentVariable("REWINDDB_GITHUB_REPO")
                ?? throw new InvalidOperationException("Falta REWINDDB_GITHUB_REPO (o --repo)")
        );
}
