using System.Text.Json;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Infrastructure.Sources.Azure;

/// <summary>
/// Pull Requests de repositorios Git de Azure DevOps, por REST API 7.1.
/// Complementa al proveedor de shelvesets TFVC.
/// </summary>
public sealed class AzureGitPullRequestProvider : ISourceChangeProvider
{
    private const string ApiVersion = "7.1";
    private readonly string? _project;
    private readonly string? _repository;
    private readonly AzureDevOpsRestClient _client;

    public AzureGitPullRequestProvider(
        string? organization = null,
        string? project = null,
        string? repository = null,
        HttpClient? httpClient = null,
        string? personalAccessToken = null)
    {
        _project = project;
        _repository = repository;
        _client = new AzureDevOpsRestClient(organization, personalAccessToken, httpClient);
    }

    public string Id => "azure-git-pr";
    public string DisplayName => "Azure DevOps (Git Pull Request)";

    public async Task<IReadOnlyList<SourceChangeSet>> ListAsync(CancellationToken cancellationToken)
    {
        using var response = await SendGetAsync(PullRequestsPath(), cancellationToken);
        response.EnsureSuccessStatusCode();
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));

        return document.RootElement.GetProperty("value").EnumerateArray()
            .Select(item => item.GetProperty("pullRequestId").GetInt32().ToString())
            .Select(id => new SourceChangeSet(id, $"PR #{id}", Id, []))
            .ToArray();
    }

    public async Task<SourceChangeSet> GetAsync(string id, CancellationToken cancellationToken)
    {
        using var detailResponse = await SendGetAsync($"{PullRequestsBase()}/{id}?api-version={ApiVersion}", cancellationToken);
        detailResponse.EnsureSuccessStatusCode();
        using var detail = JsonDocument.Parse(await detailResponse.Content.ReadAsStringAsync(cancellationToken));
        var sha = detail.RootElement.GetProperty("lastMergeSourceCommit")
            .GetProperty("commitId").GetString() ?? string.Empty;

        using var iterationsResponse = await SendGetAsync(
            $"{PullRequestsBase()}/{id}/iterations?api-version={ApiVersion}", cancellationToken);
        iterationsResponse.EnsureSuccessStatusCode();
        using var iterations = JsonDocument.Parse(await iterationsResponse.Content.ReadAsStringAsync(cancellationToken));
        var iteration = iterations.RootElement.GetProperty("value").EnumerateArray().LastOrDefault();
        var iterationId = iteration.ValueKind == JsonValueKind.Object
            ? iteration.GetProperty("id").GetInt32()
            : 0;

        using var changesResponse = await SendGetAsync(
            $"{PullRequestsBase()}/{id}/iterations/{iterationId}/changes?api-version={ApiVersion}",
            cancellationToken);
        changesResponse.EnsureSuccessStatusCode();
        using var changesDocument = JsonDocument.Parse(await changesResponse.Content.ReadAsStringAsync(cancellationToken));

        var origin = $"{Id}:{Project()}/{Repository()}#{id}";
        var changes = new List<SourceChange>();

        foreach (var element in changesDocument.RootElement.GetProperty("value").EnumerateArray())
        {
            var item = element.GetProperty("item");
            var path = item.TryGetProperty("path", out var pathProperty) ? pathProperty.GetString() : null;
            if (string.IsNullOrWhiteSpace(path) || !path.EndsWith(".sql", StringComparison.OrdinalIgnoreCase))
                continue;

            var kind = ParseKind(element.GetProperty("changeType").GetString());
            var content = kind == SourceChangeKind.Removed
                ? string.Empty
                : await GetContentAsync(path, sha, cancellationToken);

            changes.Add(new SourceChange(path, content, kind, origin));
        }

        return new SourceChangeSet(id, $"PR #{id}", origin, changes);
    }

    private async Task<string> GetContentAsync(string path, string sha, CancellationToken cancellationToken)
    {
        var url = $"/{Project()}/_apis/git/repositories/{Repository()}/items" +
                  $"?path={Uri.EscapeDataString(path)}" +
                  $"&versionDescriptor.version={Uri.EscapeDataString(sha)}" +
                  "&versionDescriptor.versionType=commit&$format=text" +
                  $"&api-version={ApiVersion}";
        using var response = await SendGetAsync(url, cancellationToken);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadAsStringAsync(cancellationToken);
    }

    private string PullRequestsBase() =>
        $"/{Project()}/_apis/git/repositories/{Repository()}/pullrequests";

    private string PullRequestsPath() => $"{PullRequestsBase()}?api-version={ApiVersion}";

    private string Project() => _project ?? Environment.GetEnvironmentVariable("REWINDDB_AZURE_PROJECT")
        ?? throw new InvalidOperationException("Falta REWINDDB_AZURE_PROJECT");

    private string Repository() => _repository ?? Environment.GetEnvironmentVariable("REWINDDB_AZURE_REPOSITORY")
        ?? throw new InvalidOperationException("Falta REWINDDB_AZURE_REPOSITORY");

    private Task<HttpResponseMessage> SendGetAsync(string relativeUrl, CancellationToken cancellationToken) =>
        _client.GetAsync(relativeUrl, cancellationToken);

    private static SourceChangeKind ParseKind(string? value) => value?.ToLowerInvariant() switch
    {
        "add" => SourceChangeKind.Added,
        "delete" => SourceChangeKind.Removed,
        "rename" => SourceChangeKind.Renamed,
        _ => SourceChangeKind.Modified
    };
}
