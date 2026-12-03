using System.Collections.Concurrent;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Api;

/// <summary>
/// Reporter que acumula mensajes para devolverlos en la respuesta de la API.
/// </summary>
public sealed class ApiProgressReporter : IProgressReporter
{
    private readonly ConcurrentQueue<string> _messages = new();

    public IReadOnlyList<string> Messages => _messages.ToArray();

    public void Report(ScriptFile script, string message) => _messages.Enqueue(message);

    public void ReportMessage(string message) => _messages.Enqueue(message);

    public void ReportSummary(ExecutionReport report) =>
        _messages.Enqueue($"executed={report.Executed}; errors={report.Errors}; elapsed={report.Elapsed.TotalSeconds:F2}s");

    public void Clear() => _messages.Clear();
}
