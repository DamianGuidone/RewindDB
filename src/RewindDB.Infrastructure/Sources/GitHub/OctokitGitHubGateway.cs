using System.Text;
using Octokit;

namespace RewindDB.Infrastructure.Sources.GitHub;

/// <summary>
/// Implementación con Octokit.NET del cliente oficial de GitHub.
/// </summary>
public sealed class OctokitGitHubGateway : IGitHubGateway
{
    private readonly GitHubClient _client;

    public OctokitGitHubGateway(string? token = null)
    {
        _client = new GitHubClient(new ProductHeaderValue("RewindDB"));
        if (!string.IsNullOrWhiteSpace(token))
            _client.Credentials = new Credentials(token);
    }

    public async Task<IReadOnlyList<string>> ListBranchesAsync(
        string owner, string repo, CancellationToken cancellationToken)
    {
        var branches = await _client.Repository.Branch.GetAll(owner, repo);
        return branches.Select(b => b.Name).ToArray();
    }

    public async Task<IReadOnlyList<GitHubFileChange>> CompareAsync(
        string owner, string repo, string baseRef, string headRef, CancellationToken cancellationToken)
    {
        var comparison = await _client.Repository.Commit.Compare(owner, repo, baseRef, headRef);
        return comparison.Files
            .Select(file => new GitHubFileChange(file.Filename, file.Status ?? "modified"))
            .ToArray();
    }

    public async Task<string> GetContentAsync(
        string owner, string repo, string path, string reference, CancellationToken cancellationToken)
    {
        var contents = await _client.Repository.Content.GetAllContentsByRef(owner, repo, path, reference);
        var encoded = contents.First().Content.Replace("\n", string.Empty).Replace("\r", string.Empty);
        return Encoding.UTF8.GetString(Convert.FromBase64String(encoded));
    }

    public async Task<IReadOnlyList<string>> ListPullRequestsAsync(
        string owner, string repo, CancellationToken cancellationToken)
    {
        var pullRequests = await _client.PullRequest.GetAllForRepository(owner, repo);
        return pullRequests.Select(pr => pr.Number.ToString()).ToArray();
    }

    public async Task<IReadOnlyList<GitHubFileChange>> GetPullRequestFilesAsync(
        string owner, string repo, int number, CancellationToken cancellationToken)
    {
        var files = await _client.PullRequest.Files(owner, repo, number);
        return files.Select(file => new GitHubFileChange(file.FileName, file.Status)).ToArray();
    }

    public async Task<string> GetPullRequestHeadShaAsync(
        string owner, string repo, int number, CancellationToken cancellationToken)
    {
        var pullRequest = await _client.PullRequest.Get(owner, repo, number);
        return pullRequest.Head.Sha;
    }
}
