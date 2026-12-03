namespace RewindDB.Infrastructure.Sources.GitHub;

public sealed record GitHubFileChange(string Path, string Status);

/// <summary>
/// Fachada mínima sobre GitHub. Permite testear el proveedor sin red.
/// </summary>
public interface IGitHubGateway
{
    Task<IReadOnlyList<string>> ListBranchesAsync(string owner, string repo, CancellationToken cancellationToken);
    Task<IReadOnlyList<GitHubFileChange>> CompareAsync(
        string owner, string repo, string baseRef, string headRef, CancellationToken cancellationToken);
    Task<string> GetContentAsync(string owner, string repo, string path, string reference, CancellationToken cancellationToken);
    Task<IReadOnlyList<string>> ListPullRequestsAsync(string owner, string repo, CancellationToken cancellationToken);
    Task<IReadOnlyList<GitHubFileChange>> GetPullRequestFilesAsync(
        string owner, string repo, int number, CancellationToken cancellationToken);
    Task<string> GetPullRequestHeadShaAsync(string owner, string repo, int number, CancellationToken cancellationToken);
}
