using System.Net.Http.Json;
using System.Text.Json;
using RewindDB.Application.Services;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Infrastructure.Ai;

/// <summary>
/// Proveedor remoto opcional con capa gratuita. Requiere REWINDDB_AI_KEY.
/// El script se sanitiza antes de enviarse.
/// </summary>
public sealed class GeminiRollbackGenerator : IRollbackGenerator
{
    private readonly HttpClient _http;

    public GeminiRollbackGenerator(HttpClient? http = null) => _http = http ?? new HttpClient();

    public string Id => "gemini";

    public async Task<RollbackSuggestion> SuggestAsync(string sql, CancellationToken cancellationToken)
    {
        var key = Environment.GetEnvironmentVariable("REWINDDB_AI_KEY")
            ?? throw new InvalidOperationException("Falta REWINDDB_AI_KEY");
        var model = Environment.GetEnvironmentVariable("REWINDDB_AI_MODEL") ?? "gemini-2.5-flash";

        var payload = new
        {
            contents = new[]
            {
                new { parts = new[] { new { text = RollbackPrompt.Build(sql) } } }
            }
        };

        using var response = await _http.PostAsJsonAsync(
            $"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}",
            payload,
            cancellationToken);
        response.EnsureSuccessStatusCode();

        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));
        var text = document.RootElement
            .GetProperty("candidates")[0]
            .GetProperty("content")
            .GetProperty("parts")[0]
            .GetProperty("text")
            .GetString() ?? string.Empty;

        return new RollbackSuggestion(text.Trim(), Id, model, [$"prompt={RollbackPrompt.Version}"]);
    }
}
