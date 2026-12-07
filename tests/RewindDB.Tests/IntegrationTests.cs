using LibGit2Sharp;
using RewindDB.Domain.Entities;
using RewindDB.Infrastructure.Sources;

namespace RewindDB.Tests;

/// <summary>
/// UC-15: integración con servicios reales, sólo cuando el entorno está completo.
/// Git local es autocontenido (repo temporal); los remotos se omiten sin sus variables.
/// Nunca corren en CI (Puerta 4 excluye Category=Integration).
/// </summary>
[Trait("Category", "Integration")]
public class IntegrationTests
{
    [Fact]
    public async Task GitLocal_Real_DiffDevuelveElSqlDelCambio()
    {
        var path = Path.Combine(Path.GetTempPath(), $"rewind-integration-{Guid.NewGuid():N}");
        try
        {
            Repository.Init(path);
            using var repository = new Repository(path);
            repository.Config.Set("user.name", "Test");
            repository.Config.Set("user.email", "test@example.com");
            var signature = new Signature("Test", "test@example.com", DateTimeOffset.Now);
            var baseName = repository.Head.FriendlyName;

            File.WriteAllText(Path.Combine(path, "01_create.sql"), "CREATE TABLE a (id int);");
            Commands.Stage(repository, "*");
            repository.Commit("inicial", signature, signature);

            Commands.Checkout(repository, repository.CreateBranch("feature"));
            File.WriteAllText(
                Path.Combine(path, "01_create.sql"),
                "CREATE TABLE a (id int); INSERT INTO a VALUES (1);");
            Commands.Stage(repository, "*");
            repository.Commit("cambio", signature, signature);

            var provider = new SourceProviderFactory().Create(
                "git-local", new SourceProviderOptions(Path: path, BaseRef: baseName));
            var sets = await provider.ListAsync(CancellationToken.None);
            Assert.Contains(sets, set => set.Id == "feature");

            var set = await provider.GetAsync("feature", CancellationToken.None);
            Assert.Single(set.SqlChanges());
            Assert.Contains("INSERT INTO a", set.SqlChanges()[0].Content, StringComparison.Ordinal);
        }
        finally
        {
            GC.Collect();
            GC.WaitForPendingFinalizers();
            try { Directory.Delete(path, recursive: true); }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException) { }
        }
    }

    [IntegrationFact("REWINDDB_GITHUB_TOKEN", "REWINDDB_GITHUB_OWNER", "REWINDDB_GITHUB_REPO")]
    public async Task GitHub_Rama_ListaBranchesReales() =>
        await ListOrFail("GitHub", async ct =>
            await new SourceProviderFactory().Create("github-branch").ListAsync(ct));

    [IntegrationFact(
        "REWINDDB_AZURE_ORG", "REWINDDB_AZURE_PAT", "REWINDDB_AZURE_PROJECT", "REWINDDB_AZURE_REPOSITORY")]
    public async Task AzureGitPr_ListaPullRequestsReales() =>
        await ListOrFail("Azure DevOps", async ct =>
            await new SourceProviderFactory().Create("azure-git-pr").ListAsync(ct));

    [IntegrationFact("REWINDDB_GITLAB_TOKEN", "REWINDDB_GITLAB_PROJECT")]
    public async Task GitLab_ListaMergeRequestsReales() =>
        await ListOrFail("GitLab", async ct =>
            await new SourceProviderFactory().Create("gitlab-mr").ListAsync(ct));

    private static async Task ListOrFail(
        string service,
        Func<CancellationToken, Task<IReadOnlyList<SourceChangeSet>>> list)
    {
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(60));
        try
        {
            var sets = await list(timeout.Token);
            Assert.NotNull(sets);
        }
        catch (Exception ex)
        {
            Assert.Fail($"{service} no respondió: {ex.Message}");
        }
    }
}
