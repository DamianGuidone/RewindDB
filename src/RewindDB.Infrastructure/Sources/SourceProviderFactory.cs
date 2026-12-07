using RewindDB.Domain.Ports;
using RewindDB.Infrastructure.Sources.Azure;
using RewindDB.Infrastructure.Sources.GitHub;
using RewindDB.Infrastructure.Sources.GitLab;
using RewindDB.Infrastructure.Sources.Local;

namespace RewindDB.Infrastructure.Sources;

/// <summary>
/// Parámetros de configuración de un origen. Nunca incluye tokens: los secretos
/// se resuelven desde variables de entorno dentro de los adaptadores.
/// </summary>
public sealed record SourceProviderOptions(
    string? Owner = null,
    string? Repository = null,
    string? BaseRef = null,
    string? Project = null,
    string? Host = null,
    string? Path = null,
    string? Organization = null);

/// <summary>
/// Construye proveedores de origen por id, sin depender de DTOs HTTP ni de la CLI.
/// Acepta los ids canónicos del registro y los alias históricos de la CLI.
/// </summary>
public sealed class SourceProviderFactory
{
    private readonly SourceCredentialStore _credentials;

    // UC-11: el store es opcional (CLI/tests); sin store, los proveedores usan sólo el entorno.
    public SourceProviderFactory(SourceCredentialStore? credentials = null)
    {
        _credentials = credentials ?? new SourceCredentialStore();
    }

    public ISourceChangeProvider Create(
        string sourceId,
        SourceProviderOptions? options = null,
        HttpClient? httpClient = null)
    {
        var o = options ?? new SourceProviderOptions();

        return Normalize(sourceId) switch
        {
            "azure-shelveset" => new AzureShelvesetProvider(o.Organization,
                personalAccessToken: _credentials.GetToken("azure"), httpClient: httpClient),
            "github-branch" => new GitHubBranchProvider(owner: o.Owner, repository: o.Repository,
                baseRef: o.BaseRef, token: _credentials.GetToken("github")),
            "github-pr" => new GitHubPullRequestProvider(owner: o.Owner, repository: o.Repository,
                token: _credentials.GetToken("github")),
            "azure-git-pr" => new AzureGitPullRequestProvider(o.Organization, o.Project, o.Repository, httpClient,
                personalAccessToken: _credentials.GetToken("azure")),
            "gitlab-mr" => new GitLabMergeRequestProvider(o.Host, o.Project, httpClient,
                token: _credentials.GetToken("gitlab")),
            "git-local" => new LocalGitProvider(o.Path, o.BaseRef),
            _ => throw new ArgumentException($"Origen desconocido: {sourceId}", nameof(sourceId))
        };
    }

    private static string Normalize(string sourceId) => sourceId.ToLowerInvariant() switch
    {
        "azure" => "azure-shelveset",
        "github" => "github-branch",
        "azure-pr" => "azure-git-pr",
        "gitlab" => "gitlab-mr",
        "git" => "git-local",
        var id => id
    };
}
