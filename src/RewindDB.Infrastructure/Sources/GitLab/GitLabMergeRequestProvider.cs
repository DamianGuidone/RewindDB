using System.Text.Json;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Infrastructure.Sources.GitLab;

/// <summary>
/// Merge Requests de GitLab por REST API v4. Configuración por entorno.
/// </summary>
public sealed class GitLabMergeRequestProvider : ISourceChangeProvider
{
    private readonly string? _host;
    private readonly string? _project;
    private readonly string? _token;
    private readonly HttpClient _http;

    public GitLabMergeRequestProvider(string? host = null, string? project = null, HttpClient? httpClient = null, string? token = null)
    {
        _host = host;
        _project = project;
        _token = token;
        _http = httpClient ?? new HttpClient();
    }

    public string Id => "gitlab-mr";
    public string DisplayName => "GitLab (Merge Request)";

    public async Task<IReadOnlyList<SourceChangeSet>> ListAsync(CancellationToken cancellationToken)
    {
        using var response = await SendGetAsync(
            $"/api/v4/projects/{ProjectEncoded()}/merge_requests?state=opened", cancellationToken);
        response.EnsureSuccessStatusCode();
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));

        return document.RootElement.EnumerateArray()
            .Select(item => item.GetProperty("iid").GetInt32().ToString())
            .Select(id => new SourceChangeSet(id, $"MR !{id}", Id, []))
            .ToArray();
    }

    public async Task<SourceChangeSet> GetAsync(string id, CancellationToken cancellationToken)
    {
        using var response = await SendGetAsync(
            $"/api/v4/projects/{ProjectEncoded()}/merge_requests/{id}/changes", cancellationToken);
        response.EnsureSuccessStatusCode();
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));

        var sha = document.RootElement.GetProperty("diff_refs").GetProperty("head_sha").GetString() ?? string.Empty;
        var origin = $"{Id}:{Project()}!{id}";
        var changes = new List<SourceChange>();

        foreach (var element in document.RootElement.GetProperty("changes").EnumerateArray())
        {
            var path = element.GetProperty("new_path").GetString() ?? string.Empty;
            if (!path.EndsWith(".sql", StringComparison.OrdinalIgnoreCase))
                continue;

            var kind = element.GetProperty("deleted_file").GetBoolean()
                ? SourceChangeKind.Removed
                : element.GetProperty("new_file").GetBoolean()
                    ? SourceChangeKind.Added
                    : element.GetProperty("renamed_file").GetBoolean()
                        ? SourceChangeKind.Renamed
                        : SourceChangeKind.Modified;

            var content = kind == SourceChangeKind.Removed
                ? string.Empty
                : await GetContentAsync(path, sha, cancellationToken);

            changes.Add(new SourceChange(path, content, kind, origin));
        }

        return new SourceChangeSet(id, $"MR !{id}", origin, changes);
    }

    private async Task<string> GetContentAsync(string path, string sha, CancellationToken cancellationToken)
    {
        var encodedPath = Uri.EscapeDataString(path).Replace("%2F", "/", StringComparison.OrdinalIgnoreCase);
        using var response = await SendGetAsync(
            $"/api/v4/projects/{ProjectEncoded()}/repository/files/{encodedPath}/raw?ref={Uri.EscapeDataString(sha)}",
            cancellationToken);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadAsStringAsync(cancellationToken);
    }

    private string Project() => _project ?? Environment.GetEnvironmentVariable("REWINDDB_GITLAB_PROJECT")
        ?? throw new InvalidOperationException("Falta REWINDDB_GITLAB_PROJECT");

    private string ProjectEncoded() => Uri.EscapeDataString(Project());

    private async Task<HttpResponseMessage> SendGetAsync(string relativeUrl, CancellationToken cancellationToken)
    {
        var host = _host ?? Environment.GetEnvironmentVariable("REWINDDB_GITLAB_HOST") ?? "https://gitlab.com";
        var token = _token ?? Environment.GetEnvironmentVariable("REWINDDB_GITLAB_TOKEN")
            ?? throw new InvalidOperationException("Falta REWINDDB_GITLAB_TOKEN");

        using var request = new HttpRequestMessage(HttpMethod.Get, host.TrimEnd('/') + relativeUrl);
        request.Headers.Add("PRIVATE-TOKEN", token);
        return await _http.SendAsync(request, cancellationToken);
    }
}
