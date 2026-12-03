using System.Net.Http.Json;
using System.Text.Json;
using RewindDB.Application.Services;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Infrastructure.Ai;

/// <summary>
/// Proveedor gratuito y local: el código no sale de la máquina.
/// </summary>
public sealed class OllamaRollbackGenerator : IRollbackGenerator
{
    private readonly HttpClient _http;
    private readonly string _endpoint;
    private readonly string _model;

    public OllamaRollbackGenerator(HttpClient? http = null, string? endpoint = null, string? model = null)
    {
        _http = http ?? new HttpClient();
        _endpoint = (endpoint ?? Environment.GetEnvironmentVariable("REWINDDB_OLLAMA_ENDPOINT")
            ?? "http://localhost:11434").TrimEnd('/');
        _model = model ?? Environment.GetEnvironmentVariable("REWINDDB_OLLAMA_MODEL") ?? "llama3.2";
    }

    public string Id => "ollama";

    public async Task<RollbackSuggestion> SuggestAsync(string sql, CancellationToken cancellationToken)
    {
        var payload = new { model = _model, prompt = RollbackPrompt.Build(sql), stream = false };
        using var response = await _http.PostAsJsonAsync($"{_endpoint}/api/generate", payload, cancellationToken);
        response.EnsureSuccessStatusCode();

        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));
        var text = document.RootElement.GetProperty("response").GetString() ?? string.Empty;
        return new RollbackSuggestion(text.Trim(), Id, _model, [$"prompt={RollbackPrompt.Version}"]);
    }
}
