using System.Text.Json;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;
using RewindDB.Infrastructure.Sources.Azure;

namespace RewindDB.Infrastructure.Sources;

/// <summary>
/// Shelvesets TFVC de Azure DevOps usando la REST API 7.1 documentada.
/// Se usa HttpClient directo en vez del cliente NuGet: ese paquete arrastra
/// dependencias con vulnerabilidades altas no resueltas.
/// El PAT y la organización se leen de variables de entorno, nunca del repo.
/// </summary>
public sealed class AzureShelvesetProvider : ISourceChangeProvider
{
    private const string ApiVersion = "7.1";
    private readonly AzureDevOpsRestClient _client;

    public AzureShelvesetProvider(
        string? organization = null,
        string? personalAccessToken = null,
        HttpClient? httpClient = null)
    {
        _client = new AzureDevOpsRestClient(organization, personalAccessToken, httpClient);
    }

    public string Id => "azure-shelveset";
    public string DisplayName => "Azure DevOps (TFVC shelvesets)";

    public async Task<IReadOnlyList<SourceChangeSet>> ListAsync(CancellationToken cancellationToken)
    {
        using var response = await SendGetAsync(
            $"/_apis/tfvc/shelvesets?api-version={ApiVersion}&$top=50", cancellationToken);
        response.EnsureSuccessStatusCode();

        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));
        var result = new List<SourceChangeSet>();

        foreach (var item in document.RootElement.GetProperty("value").EnumerateArray())
        {
            var name = item.GetProperty("name").GetString() ?? string.Empty;
            result.Add(new SourceChangeSet(name, name, Id, []));
        }
        return result;
    }

    public async Task<SourceChangeSet> GetAsync(string id, CancellationToken cancellationToken)
    {
        var encodedId = Uri.EscapeDataString(id);
        using var response = await SendGetAsync(
            $"/_apis/tfvc/shelvesets/changes?shelvesetId={encodedId}&api-version={ApiVersion}&$top=500",
            cancellationToken);
        response.EnsureSuccessStatusCode();

        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));
        var origin = $"{Id}:{id}";
        var changes = new List<SourceChange>();

        foreach (var element in document.RootElement.GetProperty("value").EnumerateArray())
        {
            var kind = ParseKind(element.GetProperty("changeType").GetString());
            var item = element.GetProperty("item");
            var path = item.TryGetProperty("path", out var pathProperty)
                ? pathProperty.GetString()
                : null;

            if (string.IsNullOrWhiteSpace(path) ||
                !path.EndsWith(".sql", StringComparison.OrdinalIgnoreCase))
                continue;

            var content = kind == SourceChangeKind.Removed
                ? string.Empty
                : await GetContentAsync(path, id, cancellationToken);

            changes.Add(new SourceChange(path, content, kind, origin));
        }

        return new SourceChangeSet(id, id, origin, changes);
    }

    private async Task<string> GetContentAsync(string path, string shelvesetId, CancellationToken cancellationToken)
    {
        var url =
            $"/_apis/tfvc/items?path={Uri.EscapeDataString(path)}" +
            $"&versionDescriptor.version={Uri.EscapeDataString(shelvesetId)}" +
            $"&versionDescriptor.versionType=shelveset&$format=text&api-version={ApiVersion}";

        using var response = await SendGetAsync(url, cancellationToken);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadAsStringAsync(cancellationToken);
    }

    private Task<HttpResponseMessage> SendGetAsync(string relativeUrl, CancellationToken cancellationToken) =>
        _client.GetAsync(relativeUrl, cancellationToken, acceptJson: true);

    private static SourceChangeKind ParseKind(string? value) => value?.ToLowerInvariant() switch
    {
        "add" => SourceChangeKind.Added,
        "delete" => SourceChangeKind.Removed,
        "rename" => SourceChangeKind.Renamed,
        _ => SourceChangeKind.Modified
    };
}
