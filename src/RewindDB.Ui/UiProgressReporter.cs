using RewindDB.Application.Services;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Ui;

/// <summary>
/// Reporter que escribe los mensajes de los casos de uso en el panel de resultados.
/// El resumen se localiza con el mismo localizador que el resto de la interfaz.
/// </summary>
public sealed class UiProgressReporter(Action<string> sink, ITextLocalizer? text = null) : IProgressReporter
{
    private readonly ITextLocalizer _text = text ?? new PassthroughTextLocalizer();

    public void Report(ScriptFile script, string message) => sink(message);

    public void ReportMessage(string message) => sink(message);

    public void ReportSummary(ExecutionReport report) =>
        sink(_text.Get("Summary", report.Executed, report.Errors, report.Elapsed.TotalSeconds));
}
