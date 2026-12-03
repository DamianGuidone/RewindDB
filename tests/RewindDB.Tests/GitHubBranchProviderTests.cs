using RewindDB.Application.Services;
using RewindDB.Domain.Entities;
using RewindDB.Infrastructure.Sources.GitHub;

namespace RewindDB.Tests;

public class GitHubBranchProviderTests
{
    private static GitHubBranchProvider CreateProvider() =>
        new(new FakeGitHubGateway(), "owner", "repo", "main");

    [Fact]
    public async Task ListaRamasSinRed()
    {
        var sets = await CreateProvider().ListAsync(CancellationToken.None);

        Assert.Equal(2, sets.Count);
        Assert.Contains(sets, s => s.Id == "feature/sql");
    }

    [Fact]
    public async Task ComparaRamaYMaterializaSoloScriptsSql()
    {
        var changeSet = await CreateProvider().GetAsync("feature/sql", CancellationToken.None);

        Assert.Equal(2, changeSet.Changes.Count);
        Assert.Contains(changeSet.Changes, c => c.Kind == SourceChangeKind.Removed);
        var sql = changeSet.SqlChanges();
        Assert.Single(sql);
        Assert.Contains("CREATE TABLE", sql[0].Content, StringComparison.Ordinal);

        var folder = Path.Combine(Path.GetTempPath(), $"rewind-github-{Guid.NewGuid():N}");
        try
        {
            var scripts = await new SourceChangeMaterializer()
                .MaterializeAsync(changeSet, folder, CancellationToken.None);
            Assert.Single(scripts);
            Assert.Contains("owner/repo@main...feature/sql", scripts[0].Origin!, StringComparison.Ordinal);
        }
        finally
        {
            Directory.Delete(folder, recursive: true);
        }
    }
}

internal sealed class FakeGitHubGateway : IGitHubGateway
{
    public Task<IReadOnlyList<string>> ListBranchesAsync(
        string owner, string repo, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<string>>(["main", "feature/sql"]);

    public Task<IReadOnlyList<GitHubFileChange>> CompareAsync(
        string owner, string repo, string baseRef, string headRef, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<GitHubFileChange>>(
        [
            new("sql/01_create.sql", "modified"),
            new("README.md", "modified"),
            new("sql/old.sql", "removed")
        ]);

    public Task<string> GetContentAsync(
        string owner, string repo, string path, string reference, CancellationToken cancellationToken) =>
        Task.FromResult("CREATE TABLE demo (id int);");

    public Task<IReadOnlyList<string>> ListPullRequestsAsync(
        string owner, string repo, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<string>>(["7"]);

    public Task<IReadOnlyList<GitHubFileChange>> GetPullRequestFilesAsync(
        string owner, string repo, int number, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<GitHubFileChange>>([new("sql/01_create.sql", "modified")]);

    public Task<string> GetPullRequestHeadShaAsync(
        string owner, string repo, int number, CancellationToken cancellationToken) =>
        Task.FromResult("abc123");
}
