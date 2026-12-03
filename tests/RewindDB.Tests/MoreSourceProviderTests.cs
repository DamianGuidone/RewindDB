using System.Net;
using System.Text;
using RewindDB.Infrastructure.Sources.Azure;
using RewindDB.Infrastructure.Sources.GitHub;
using RewindDB.Infrastructure.Sources.GitLab;
using RewindDB.Infrastructure.Sources.Local;
using LibGit2Sharp;

namespace RewindDB.Tests;

public class MoreSourceProviderTests
{
    [Fact]
    public async Task GitHubPullRequest_FiltraSqlYConservaOrigen()
    {
        var provider = new GitHubPullRequestProvider(new FakeGitHubGateway(), "owner", "repo");

        var sets = await provider.ListAsync(CancellationToken.None);
        Assert.Single(sets);

        var set = await provider.GetAsync("7", CancellationToken.None);
        Assert.Single(set.SqlChanges());
        Assert.Contains("github-pr:owner/repo#7", set.Origin, StringComparison.Ordinal);
    }

    [Fact]
    public async Task GitLocal_DiffEntreRamasDevuelveSoloSqlModificado()
    {
        var path = Path.Combine(Path.GetTempPath(), $"rewind-git-{Guid.NewGuid():N}");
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
            File.WriteAllText(Path.Combine(path, "01_create.sql"), "CREATE TABLE a (id int); INSERT INTO a VALUES (1);");
            File.WriteAllText(Path.Combine(path, "README.md"), "documentación");
            Commands.Stage(repository, "*");
            repository.Commit("cambio", signature, signature);

            var provider = new LocalGitProvider(path, baseName);
            var set = await provider.GetAsync("feature", CancellationToken.None);

            Assert.Single(set.SqlChanges());
            Assert.Contains("INSERT", set.SqlChanges()[0].Content, StringComparison.Ordinal);
        }
        finally
        {
            // libgit2 mantiene handles de archivos; forzar liberación antes de borrar.
            GC.Collect();
            GC.WaitForPendingFinalizers();
            try
            {
                Directory.Delete(path, recursive: true);
            }
            catch (IOException)
            {
                // El directorio temporal queda para el limpiador del SO.
            }
            catch (UnauthorizedAccessException)
            {
                // Ídem en Windows.
            }
        }
    }

    [Fact]
    public async Task AzureGitPullRequest_ConHttpClientFalso()
    {
        var previous = Environment.GetEnvironmentVariable("REWINDDB_AZURE_PAT");
        Environment.SetEnvironmentVariable("REWINDDB_AZURE_PAT", "falso");
        try
        {
            using var http = new HttpClient(new FakeAzureGitHandler());
            var provider = new AzureGitPullRequestProvider("https://dev.azure.com/ejemplo", "repo", "repo", http);

            var sets = await provider.ListAsync(CancellationToken.None);
            Assert.Single(sets);
            Assert.Equal("5", sets[0].Id);

            var set = await provider.GetAsync("5", CancellationToken.None);
            Assert.Single(set.SqlChanges());
            Assert.Contains("SELECT 1", set.SqlChanges()[0].Content, StringComparison.Ordinal);
        }
        finally
        {
            Environment.SetEnvironmentVariable("REWINDDB_AZURE_PAT", previous);
        }
    }

    [Fact]
    public async Task GitLabMergeRequest_ConHttpClientFalso()
    {
        var previous = Environment.GetEnvironmentVariable("REWINDDB_GITLAB_TOKEN");
        Environment.SetEnvironmentVariable("REWINDDB_GITLAB_TOKEN", "falso");
        try
        {
            using var http = new HttpClient(new FakeGitLabHandler());
            var provider = new GitLabMergeRequestProvider("https://gitlab.com", "grupo/proyecto", http);

            var sets = await provider.ListAsync(CancellationToken.None);
            Assert.Single(sets);
            Assert.Equal("9", sets[0].Id);

            var set = await provider.GetAsync("9", CancellationToken.None);
            Assert.Single(set.SqlChanges());
            Assert.Contains("SELECT 1", set.SqlChanges()[0].Content, StringComparison.Ordinal);
        }
        finally
        {
            Environment.SetEnvironmentVariable("REWINDDB_GITLAB_TOKEN", previous);
        }
    }
}

internal sealed class FakeAzureGitHandler : HttpMessageHandler
{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var url = request.RequestUri!.ToString();
        if (url.Contains("/iterations/1/changes", StringComparison.Ordinal))
            return Json("""{"value":[{"changeType":"edit","item":{"path":"$/repo/sql/01.sql"}}]}""");
        if (url.Contains("/iterations?", StringComparison.Ordinal))
            return Json("""{"value":[{"id":1}]}""");
        if (url.Contains("/pullrequests/5?", StringComparison.Ordinal) && !url.Contains("changes", StringComparison.Ordinal))
            return Json("""{"lastMergeSourceCommit":{"commitId":"abc"}}""");
        if (url.Contains("/pullrequests?", StringComparison.Ordinal))
            return Json("""{"value":[{"pullRequestId":5}]}""");
        if (url.Contains("/items?", StringComparison.Ordinal))
            return Text("SELECT 1;");
        throw new InvalidOperationException(url);
    }

    private static Task<HttpResponseMessage> Json(string body) => Text(body, "application/json");

    private static Task<HttpResponseMessage> Text(string body, string mediaType = "text/plain") =>
        Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(body, Encoding.UTF8, mediaType)
        });
}

internal sealed class FakeGitLabHandler : HttpMessageHandler
{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var url = request.RequestUri!.ToString();
        if (url.Contains("/merge_requests/9/changes", StringComparison.Ordinal))
            return Json("""{"diff_refs":{"head_sha":"abc"},"changes":[{"new_path":"sql/01.sql","deleted_file":false,"new_file":false,"renamed_file":false}]}""");
        if (url.Contains("/merge_requests?", StringComparison.Ordinal))
            return Json("""[{"iid":9}]""");
        if (url.Contains("/repository/files/", StringComparison.Ordinal))
            return Text("SELECT 1;");
        throw new InvalidOperationException(url);
    }

    private static Task<HttpResponseMessage> Json(string body) => Text(body, "application/json");

    private static Task<HttpResponseMessage> Text(string body, string mediaType = "text/plain") =>
        Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(body, Encoding.UTF8, mediaType)
        });
}
