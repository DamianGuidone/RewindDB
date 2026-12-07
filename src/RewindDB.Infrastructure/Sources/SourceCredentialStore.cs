using System.Collections.Concurrent;

namespace RewindDB.Infrastructure.Sources;

/// <summary>
/// Credenciales de orígenes remotos cargadas desde la GUI (UC-11).
/// Viven sólo en la memoria del proceso: nunca se persisten en disco ni se
/// devuelven al navegador. Prioridad: sesión → variable de entorno.
/// </summary>
public sealed class SourceCredentialStore
{
    private readonly ConcurrentDictionary<string, string> _session =
        new(StringComparer.OrdinalIgnoreCase);

    /// <summary>Servicios con token (Git local no se loguea).</summary>
    public static readonly string[] TokenServices = ["github", "azure", "gitlab"];

    public string? GetToken(string service) =>
        _session.TryGetValue(service, out var token) && !string.IsNullOrWhiteSpace(token)
            ? token
            : EnvironmentToken(service);

    public bool HasSession(string service) =>
        _session.TryGetValue(service, out var token) && !string.IsNullOrWhiteSpace(token);

    public bool HasEnvironment(string service) =>
        !string.IsNullOrWhiteSpace(EnvironmentToken(service));

    /// <summary>Estado sin exponer el secreto: session | environment | none.</summary>
    public string GetStatus(string service) =>
        HasSession(service) ? "session" :
        HasEnvironment(service) ? "environment" : "none";

    public void Set(string service, string token)
    {
        if (!string.IsNullOrWhiteSpace(token))
            _session[service] = token.Trim();
    }

    public void Remove(string service) => _session.TryRemove(service, out _);

    private static string? EnvironmentToken(string service) => service.ToLowerInvariant() switch
    {
        "github" => Environment.GetEnvironmentVariable("REWINDDB_GITHUB_TOKEN"),
        "azure" => Environment.GetEnvironmentVariable("REWINDDB_AZURE_PAT"),
        "gitlab" => Environment.GetEnvironmentVariable("REWINDDB_GITLAB_TOKEN"),
        _ => null
    };
}
