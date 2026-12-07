using System.Net.Http.Headers;
using System.Text;

namespace RewindDB.Infrastructure.Sources.Azure;

/// <summary>
/// Cliente REST mínimo de Azure DevOps (UC-13): resuelve organización y PAT
/// (parámetro → variable de entorno), arma la URL base y la autenticación Basic.
/// Única implementación de credenciales para shelvesets, PRs Git y la prueba de conexión.
/// </summary>
public sealed class AzureDevOpsRestClient
{
    private readonly string? _organization;
    private readonly string? _personalAccessToken;
    private readonly HttpClient _http;

    public AzureDevOpsRestClient(
        string? organization = null,
        string? personalAccessToken = null,
        HttpClient? httpClient = null)
    {
        _organization = organization;
        _personalAccessToken = personalAccessToken;
        _http = httpClient ?? new HttpClient();
    }

    public async Task<HttpResponseMessage> GetAsync(
        string relativeUrl,
        CancellationToken cancellationToken,
        bool acceptJson = false)
    {
        var organization = _organization
            ?? Environment.GetEnvironmentVariable("REWINDDB_AZURE_ORG")
            ?? throw new InvalidOperationException("Falta REWINDDB_AZURE_ORG");
        var pat = _personalAccessToken
            ?? Environment.GetEnvironmentVariable("REWINDDB_AZURE_PAT")
            ?? throw new InvalidOperationException("Falta REWINDDB_AZURE_PAT");

        var baseUrl = organization.StartsWith("http", StringComparison.OrdinalIgnoreCase)
            ? organization.TrimEnd('/')
            : $"https://dev.azure.com/{organization.TrimEnd('/')}";

        using var request = new HttpRequestMessage(HttpMethod.Get, baseUrl + relativeUrl);
        request.Headers.Authorization = new AuthenticationHeaderValue(
            "Basic",
            Convert.ToBase64String(Encoding.ASCII.GetBytes($":{pat}")));
        if (acceptJson)
            request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

        return await _http.SendAsync(request, cancellationToken);
    }
}
