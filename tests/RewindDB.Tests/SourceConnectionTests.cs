using System.Net;
using System.Text;
using LibGit2Sharp;
using RewindDB.Infrastructure.Sources;

namespace RewindDB.Tests;

/// <summary>
/// UC-11: prueba de conexiones a servicios con HTTP simulado (sin red ni secretos reales).
/// </summary>
public sealed class SourceConnectionTests
{
    private sealed class StubHandler(HttpStatusCode status, string body = "{}") : HttpMessageHandler
    {
        public HttpRequestMessage? LastRequest { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request, CancellationToken cancellationToken)
        {
            LastRequest = request;
            return Task.FromResult(new HttpResponseMessage(status)
            {
                Content = new StringContent(body, Encoding.UTF8, "application/json")
            });
        }
    }

    private static SourceConnectionTester Tester(StubHandler handler, SourceCredentialStore? store = null) =>
        new(new HttpClient(handler), store ?? new SourceCredentialStore());

    [Fact]
    public async Task GitHubValidoDevuelveElUsuarioYUsaBearer()
    {
        var handler = new StubHandler(HttpStatusCode.OK, """{"login":"octocat"}""");
        var detail = await Tester(handler).TestAsync(
            new SourceConnectionProbe("github", Token: "token-secreto"), CancellationToken.None);

        Assert.Contains("octocat", detail);
        Assert.Equal("Bearer", handler.LastRequest!.Headers.Authorization!.Scheme);
        Assert.Equal("token-secreto", handler.LastRequest.Headers.Authorization.Parameter);
    }

    [Fact]
    public async Task GitHubInvalidoLanzaYNoGuardaLaSesion()
    {
        var store = new SourceCredentialStore();
        var handler = new StubHandler(HttpStatusCode.Unauthorized);

        await Assert.ThrowsAsync<InvalidOperationException>(() => Tester(handler, store).TestAsync(
            new SourceConnectionProbe("github", Token: "malo"), CancellationToken.None));

        Assert.False(store.HasSession("github"));
    }

    [Fact]
    public async Task AzureSinOrganizacionFallaYGITLabUsaPrivateToken()
    {
        var handler = new StubHandler(HttpStatusCode.OK, """{"value":[]}""");
        var tester = Tester(handler);

        await Assert.ThrowsAsync<InvalidOperationException>(() => tester.TestAsync(
            new SourceConnectionProbe("azure", Token: "pat"), CancellationToken.None));

        var detail = await tester.TestAsync(
            new SourceConnectionProbe("azure", Token: "pat", Organization: "miorg"), CancellationToken.None);
        Assert.Contains("miorg", detail);
        Assert.Equal("Basic", handler.LastRequest!.Headers.Authorization!.Scheme);

        var gitlabHandler = new StubHandler(HttpStatusCode.OK, """{"username":"dev"}""");
        var gitlabDetail = await Tester(gitlabHandler).TestAsync(
            new SourceConnectionProbe("gitlab", Token: "tok", Host: "https://gitlab.example.com"),
            CancellationToken.None);
        Assert.Contains("dev", gitlabDetail);
        Assert.Equal("tok", gitlabHandler.LastRequest!.Headers.GetValues("PRIVATE-TOKEN").Single());
    }

    [Fact]
    public async Task GitLocalValidaRepositoriosYRechazaCarpetasComunes()
    {
        var root = Path.Combine(Path.GetTempPath(), "rewinddb-uc11-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(root);
        try
        {
            var tester = Tester(new StubHandler(HttpStatusCode.OK));

            await Assert.ThrowsAsync<InvalidOperationException>(() => tester.TestAsync(
                new SourceConnectionProbe("git-local", Path: root), CancellationToken.None));

            var repoPath = Repository.Init(root);
            var detail = await tester.TestAsync(
                new SourceConnectionProbe("git-local", Path: repoPath), CancellationToken.None);
            Assert.Contains("Repositorio válido", detail);
        }
        finally
        {
            if (Directory.Exists(root)) Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    public void ElAlmacenResuelveSesionAntesQueEntornoYPermiteQuitar()
    {
        var store = new SourceCredentialStore();
        Assert.False(store.HasSession("github"));

        store.Set("github", "  token-sesion  ");
        Assert.True(store.HasSession("github"));
        Assert.Equal("token-sesion", store.GetToken("github"));
        Assert.Equal("session", store.GetStatus("github"));

        store.Remove("github");
        Assert.False(store.HasSession("github"));
        Assert.Equal(store.HasEnvironment("github") ? "environment" : "none", store.GetStatus("github"));
    }
}
