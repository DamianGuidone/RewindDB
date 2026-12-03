using RewindDB.Domain.Entities;

namespace RewindDB.Domain.Ports;

/// <summary>
/// Salida de progreso. La CLI y una futura GUI implementan este puerto.
/// El dominio no sabe si hay consola, ventana o nada.
/// </summary>
public interface IProgressReporter
{
    void Report(ScriptFile script, string message);
    void ReportMessage(string message);
    void ReportSummary(ExecutionReport report);
}
