using System.Net;
using System.Text;
using RewindDB.Application.Services;
using RewindDB.Domain.Entities;
using RewindDB.Infrastructure.Sources;

namespace RewindDB.Tests;

public class AzureShelvesetProviderTests
{
    private static AzureShelvesetProvider CreateProvider()
    {
        var handler = new FakeAzureHandler();
        return new AzureShelvesetProvider("https://dev.azure.com/ejemplo", "pat-falso", new HttpClient(handler));
    }

    [Fact]
    public async Task ListaYDescargaShelvesetSinRed()
    {
        var provider = CreateProvider();

        var sets = await provider.ListAsync(CancellationToken.None);
        Assert.Single(sets);
        Assert.Equal("S1", sets[0].Id);

        var set = await provider.GetAsync("S1", CancellationToken.None);
        Assert.Equal(2, set.Changes.Count);
        Assert.Contains(set.Changes, c => c.Kind == SourceChangeKind.Removed);

        var sql = set.SqlChanges();
        Assert.Single(sql);
        Assert.Contains("CREATE TABLE", sql[0].Content, StringComparison.Ordinal);
    }

    [Fact]
    public async Task MaterializaLosScriptsConOrigen()
    {
        var folder = Path.Combine(Path.GetTempPath(), $"rewind-source-{Guid.NewGuid():N}");
        try
        {
            var provider = CreateProvider();
            var set = await provider.GetAsync("S1", CancellationToken.None);
            var scripts = await new SourceChangeMaterializer()
                .MaterializeAsync(set, folder, CancellationToken.None);

            Assert.Single(scripts);
            Assert.True(File.Exists(scripts[0].RelativePath));
            Assert.Equal("azure-shelveset:S1", scripts[0].Origin);
        }
        finally
        {
            Directory.Delete(folder, recursive: true);
        }
    }
}

internal sealed class FakeAzureHandler : HttpMessageHandler
{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var url = request.RequestUri!.ToString();

        if (url.Contains("/tfvc/shelvesets/changes", StringComparison.Ordinal))
            return Json("""{"value":[{"changeType":"edit","item":{"path":"$/demo/01_create.sql"}},{"changeType":"delete","item":{"path":"$/demo/old.sql"}}]}""");

        if (url.Contains("/tfvc/shelvesets?", StringComparison.Ordinal))
            return Json("""{"value":[{"name":"S1"}]}""");

        if (url.Contains("/tfvc/items?", StringComparison.Ordinal))
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent("CREATE TABLE demo (id int);", Encoding.UTF8, "text/plain")
            });

        throw new InvalidOperationException($"URL inesperada: {url}");
    }

    private static Task<HttpResponseMessage> Json(string body) =>
        Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(body, Encoding.UTF8, "application/json")
        });
}
