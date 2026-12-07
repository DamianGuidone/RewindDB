using System.Net;
using System.Text;
using RewindDB.Infrastructure.Sources;
using RewindDB.Infrastructure.Sources.Azure;

namespace RewindDB.Tests;

/// <summary>
/// UC-13: el cliente compartido arma URL base y Basic igual que los proveedores.
/// </summary>
public sealed class AzureDevOpsRestClientTests
{
    private sealed class StubHandler(string body) : HttpMessageHandler
    {
        public HttpRequestMessage? LastRequest { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request, CancellationToken cancellationToken)
        {
            LastRequest = request;
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(body, Encoding.UTF8, "application/json")
            });
        }
    }

    private static string ExpectedBasic(string pat) =>
        Convert.ToBase64String(Encoding.ASCII.GetBytes(":" + pat));

    [Fact]
    public async Task UsaDevAzureConElNombreDeLaOrganizacion()
    {
        var handler = new StubHandler("{}");
        var client = new AzureDevOpsRestClient("mi-org", "pat-secreto", new HttpClient(handler));

        using var response = await client.GetAsync("/_apis/projects?api-version=7.1", CancellationToken.None);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("https://dev.azure.com/mi-org/_apis/projects?api-version=7.1",
            handler.LastRequest!.RequestUri!.ToString());
        Assert.Equal("Basic", handler.LastRequest.Headers.Authorization!.Scheme);
        Assert.Equal(ExpectedBasic("pat-secreto"), handler.LastRequest.Headers.Authorization.Parameter);
        Assert.Empty(handler.LastRequest.Headers.Accept);
    }

    [Fact]
    public async Task UsaLaUrlTalCualSiLaOrganizacionYaEsUnaUrl()
    {
        var handler = new StubHandler("{}");
        var client = new AzureDevOpsRestClient(
            "https://dev.azure.example.com/", "pat", new HttpClient(handler));

        using var response = await client.GetAsync("/_apis/tfvc/shelvesets", CancellationToken.None,
            acceptJson: true);

        Assert.Equal("https://dev.azure.example.com/_apis/tfvc/shelvesets",
            handler.LastRequest!.RequestUri!.ToString());
        Assert.Contains(handler.LastRequest.Headers.Accept,
            h => h.MediaType == "application/json");
    }

    [Fact]
    public async Task LosProveedoresUsanElClienteCompartido()
    {
        var shelvesetHandler = new StubHandler("""{"value":[{"name":"shelf-1"}]}""");
        var shelveset = new AzureShelvesetProvider("mi-org", "pat", new HttpClient(shelvesetHandler));
        var sets = await shelveset.ListAsync(CancellationToken.None);
        Assert.Equal("shelf-1", Assert.Single(sets).Id);
        Assert.Equal(ExpectedBasic("pat"),
            shelvesetHandler.LastRequest!.Headers.Authorization!.Parameter);
        Assert.Contains(shelvesetHandler.LastRequest.Headers.Accept,
            h => h.MediaType == "application/json");

        var prHandler = new StubHandler("""{"value":[{"pullRequestId":7}]}""");
        var prs = new AzureGitPullRequestProvider(
            "mi-org", "MiProyecto", "MiRepo", new HttpClient(prHandler), "pat");
        var list = await prs.ListAsync(CancellationToken.None);
        Assert.Equal("7", Assert.Single(list).Id);
        Assert.Equal(
            "https://dev.azure.com/mi-org/MiProyecto/_apis/git/repositories/MiRepo/pullrequests?api-version=7.1",
            prHandler.LastRequest!.RequestUri!.ToString());
        Assert.Empty(prHandler.LastRequest.Headers.Accept);
    }
}
