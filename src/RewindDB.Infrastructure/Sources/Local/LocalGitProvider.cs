using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;
using LibGit2Sharp;

namespace RewindDB.Infrastructure.Sources.Local;

/// <summary>
/// Diff entre dos refs de un repositorio git local. Sin red, sin credenciales.
/// </summary>
public sealed class LocalGitProvider : ISourceChangeProvider
{
    private readonly string? _repositoryPath;
    private readonly string? _baseRef;

    public LocalGitProvider(string? repositoryPath = null, string? baseRef = null)
    {
        _repositoryPath = repositoryPath;
        _baseRef = baseRef;
    }

    public string Id => "git-local";
    public string DisplayName => "Git local (diff entre refs)";

    public Task<IReadOnlyList<SourceChangeSet>> ListAsync(CancellationToken cancellationToken)
    {
        using var repository = new Repository(RepositoryPath());
        var branches = repository.Branches.Select(b => b.FriendlyName).ToArray();
        return Task.FromResult<IReadOnlyList<SourceChangeSet>>(
            branches.Select(b => new SourceChangeSet(b, b, Id, [])).ToArray());
    }

    public Task<SourceChangeSet> GetAsync(string id, CancellationToken cancellationToken)
    {
        using var repository = new Repository(RepositoryPath());
        var baseName = _baseRef ?? Environment.GetEnvironmentVariable("REWINDDB_GIT_BASE") ?? "main";
        var baseCommit = Resolve(repository, baseName);
        var headCommit = Resolve(repository, id);

        var origin = $"{Id}:{RepositoryPath()}@{baseName}...{id}";
        var changes = new List<SourceChange>();

        foreach (var change in repository.Diff.Compare<TreeChanges>(baseCommit.Tree, headCommit.Tree))
        {
            if (!change.Path.EndsWith(".sql", StringComparison.OrdinalIgnoreCase))
                continue;

            var kind = change.Status switch
            {
                ChangeKind.Deleted => SourceChangeKind.Removed,
                ChangeKind.Added => SourceChangeKind.Added,
                ChangeKind.Renamed => SourceChangeKind.Renamed,
                _ => SourceChangeKind.Modified
            };

            var content = string.Empty;
            if (kind != SourceChangeKind.Removed && headCommit[change.Path]?.Target is Blob blob)
                content = blob.GetContentText();

            changes.Add(new SourceChange(change.Path, content, kind, origin));
        }

        return Task.FromResult<SourceChangeSet>(new SourceChangeSet(id, id, origin, changes));
    }

    private string RepositoryPath() =>
        _repositoryPath ?? Environment.GetEnvironmentVariable("REWINDDB_GIT_PATH")
        ?? throw new InvalidOperationException("Falta REWINDDB_GIT_PATH");

    private static Commit Resolve(Repository repository, string reference) =>
        repository.Lookup<Commit>(reference)
        ?? repository.Branches[reference]?.Tip
        ?? throw new InvalidOperationException($"Ref no encontrada: {reference}");
}
