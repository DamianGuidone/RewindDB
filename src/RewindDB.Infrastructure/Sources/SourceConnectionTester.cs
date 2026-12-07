using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using LibGit2Sharp;

namespace RewindDB.Infrastructure.Sources;

/// <summary>Datos para probar una conexión (UC-11). El token tipeado pisa al de la sesión/entorno.</summary>
public sealed record SourceConnectionProbe(
    string Service,
    string? Token = null,
    string? Host = null,
    string? Organization = null,
    string? Path = null);

/// <summary>
/// Valida credenciales contra cada servicio con una llamada liviana.
/// Nunca guarda el token: eso lo hace el endpoint sólo si la prueba pasa.
/// </summary>
public sealed class SourceConnectionTester
{
    private readonly HttpClient _http;
    private readonly SourceCredentialStore _store;

    public SourceConnectionTester(HttpClient? httpClient = null, SourceCredentialStore? store = null)
    {
        _http = httpClient ?? new HttpClient();
        _store = store ?? new SourceCredentialStore();
    }

    public async Task<string> TestAsync(SourceConnectionProbe probe, CancellationToken cancellationToken)
    {
        var service = probe.Service.ToLowerInvariant();
        try
        {
            return service switch
            {
                "github" => await TestGitHub(probe, cancellationToken),
                "azure" => await TestAzure(probe, cancellationToken),
                "gitlab" => await TestGitLab(probe, cancellationToken),
                "git-local" => TestLocalGit(probe),
                _ => throw new ArgumentException($"Servicio desconocido: {probe.Service}", nameof(probe))
            };
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            throw new InvalidOperationException($"No se pudo contactar el servicio: {ex.Message}", ex);
        }
    }

    private async Task<string> TestGitHub(SourceConnectionProbe probe, CancellationToken cancellationToken)
    {
        var token = RequiredToken(probe, "github", "GitHub");
        using var request = new HttpRequestMessage(HttpMethod.Get, "https://api.github.com/user");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        request.Headers.UserAgent.ParseAdd("RewindDB");
        using var response = await _http.SendAsync(request, cancellationToken);
        await EnsureSuccess(response, "GitHub");
        var login = await ReadJsonString(response, "login", cancellationToken);
        return string.IsNullOrWhiteSpace(login) ? "Conectado a GitHub" : $"Conectado como {login}";
    }

    private async Task<string> TestAzure(SourceConnectionProbe probe, CancellationToken cancellationToken)
    {
        var organization = FirstNonEmpty(probe.Organization,
                Environment.GetEnvironmentVariable("REWINDDB_AZURE_ORG"))
            ?? throw new InvalidOperationException("Falta la organización de Azure DevOps.");
        var token = RequiredToken(probe, "azure", "Azure DevOps");
        var url = $"https://dev.azure.com/{Uri.EscapeDataString(organization)}/_apis/projects?api-version=7.1-preview.4";
        using var request = new HttpRequestMessage(HttpMethod.Get, url);
        var basic = Convert.ToBase64String(Encoding.ASCII.GetBytes(":" + token));
        request.Headers.Authorization = new AuthenticationHeaderValue("Basic", basic);
        using var response = await _http.SendAsync(request, cancellationToken);
        await EnsureSuccess(response, "Azure DevOps");
        return $"Conectado a la organización {organization}";
    }

    private async Task<string> TestGitLab(SourceConnectionProbe probe, CancellationToken cancellationToken)
    {
        var host = (FirstNonEmpty(probe.Host,
                Environment.GetEnvironmentVariable("REWINDDB_GITLAB_HOST")) ?? "https://gitlab.com")
            .TrimEnd('/');
        var token = RequiredToken(probe, "gitlab", "GitLab");
        using var request = new HttpRequestMessage(HttpMethod.Get, $"{host}/api/v4/user");
        request.Headers.Add("PRIVATE-TOKEN", token);
        using var response = await _http.SendAsync(request, cancellationToken);
        await EnsureSuccess(response, "GitLab");
        var user = await ReadJsonString(response, "username", cancellationToken);
        return string.IsNullOrWhiteSpace(user) ? "Conectado a GitLab" : $"Conectado como {user}";
    }

    private static string TestLocalGit(SourceConnectionProbe probe)
    {
        var path = FirstNonEmpty(probe.Path,
                Environment.GetEnvironmentVariable("REWINDDB_GIT_PATH"))
            ?? throw new InvalidOperationException("Falta la ruta del repositorio local.");
        try
        {
            using var repository = new Repository(path);
            return $"Repositorio válido: {repository.Info.Path}";
        }
        catch (Exception ex) when (ex is RepositoryNotFoundException or ArgumentException)
        {
            throw new InvalidOperationException($"No es un repositorio git válido: {path}");
        }
    }

    private string RequiredToken(SourceConnectionProbe probe, string service, string displayName) =>
        FirstNonEmpty(probe.Token, _store.GetToken(service))
        ?? throw new InvalidOperationException($"Falta el token de {displayName}.");

    private static string? FirstNonEmpty(string? value, string? fallback) =>
        !string.IsNullOrWhiteSpace(value) ? value.Trim() :
        !string.IsNullOrWhiteSpace(fallback) ? fallback.Trim() : null;

    private static async Task EnsureSuccess(HttpResponseMessage response, string displayName)
    {
        if (!response.IsSuccessStatusCode)
            throw new InvalidOperationException(
                $"{displayName} respondió {(int)response.StatusCode} ({response.ReasonPhrase}). Revisá el token.");
    }

    private static async Task<string?> ReadJsonString(
        HttpResponseMessage response, string property, CancellationToken cancellationToken)
    {
        try
        {
            using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));
            return document.RootElement.TryGetProperty(property, out var value) ? value.GetString() : null;
        }
        catch (JsonException)
        {
            return null;
        }
    }
}
