using System.Net;
using System.Text;
using RewindDB.Application.Services;
using RewindDB.Application.UseCases;
using RewindDB.Domain.Ports;
using RewindDB.Infrastructure.Ai;
using RewindDB.Tests.Fakes;

namespace RewindDB.Tests;

public class AiRollbackTests
{
    [Fact]
    public void SanitizaComentariosYLiterales()
    {
        var result = RollbackPrompt.Sanitize(
            "INSERT INTO users (mail) VALUES ('juan@empresa.com'); -- dato real\nSELECT 1;");

        Assert.DoesNotContain("juan@empresa.com", result, StringComparison.Ordinal);
        Assert.DoesNotContain("--", result, StringComparison.Ordinal);
        Assert.Contains("'?'", result, StringComparison.Ordinal);
    }

    [Fact]
    public async Task SugerenciaSiempreNoVerificadaYRecibeTextoSanitizado()
    {
        var generator = new FakeRollbackGenerator();
        var resolver = new RollbackGeneratorResolver([generator]);
        var scripts = new FakeScripts();
        scripts.Contents["01.sql"] = "INSERT INTO demo VALUES ('secreto');";

        var suggestion = await new SuggestRollback(resolver, scripts)
            .ExecuteAsync("01.sql", "fake", CancellationToken.None);

        Assert.False(suggestion.IsVerified);
        Assert.Contains("prompt=", suggestion.Notes[0], StringComparison.Ordinal);
        Assert.DoesNotContain("secreto", generator.LastInput, StringComparison.Ordinal);
        Assert.Contains("'?'", generator.LastInput, StringComparison.Ordinal);
    }

    [Fact]
    public void ResolverOfreceLosDosProveedoresGratuitos()
    {
        var resolver = RollbackGeneratorResolver.CreateDefault();

        Assert.Equal(2, resolver.All.Count);
        Assert.Equal("ollama", resolver.Get("ollama").Id);
        Assert.Equal("gemini", resolver.Get("GEMINI").Id);
        Assert.Throws<ArgumentException>(() => resolver.Get("inexistente"));
    }

    [Fact]
    public async Task Ollama_ParseaRespuestaConHttpClientFalso()
    {
        using var http = new HttpClient(new FakeOllamaHandler());
        var generator = new OllamaRollbackGenerator(http, "http://local", "modelo-falso");

        var suggestion = await generator.SuggestAsync("DELETE FROM demo;", CancellationToken.None);

        Assert.Equal("DELETE FROM demo WHERE id = ?;", suggestion.Sql);
        Assert.Equal("ollama", suggestion.ProviderId);
        Assert.False(suggestion.IsVerified);
    }
}

internal sealed class FakeRollbackGenerator : IRollbackGenerator
{
    public string Id => "fake";
    public string? LastInput { get; private set; }

    public Task<RewindDB.Domain.Entities.RollbackSuggestion> SuggestAsync(
        string sql, CancellationToken cancellationToken)
    {
        LastInput = sql;
        return Task.FromResult(new RewindDB.Domain.Entities.RollbackSuggestion(
            "DELETE FROM demo WHERE id = ?;", Id, "fixture", ["prompt=test"]));
    }
}

internal sealed class FakeOllamaHandler : HttpMessageHandler
{
    protected override Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request, CancellationToken cancellationToken)
    {
        if (!request.RequestUri!.ToString().EndsWith("/api/generate", StringComparison.Ordinal))
            throw new InvalidOperationException(request.RequestUri.ToString());

        return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(
                "{\"response\":\"DELETE FROM demo WHERE id = ?;\"}", Encoding.UTF8, "application/json")
        });
    }
}
