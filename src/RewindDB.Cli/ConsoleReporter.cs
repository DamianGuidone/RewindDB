using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Cli;

public sealed class ConsoleReporter(ITextLocalizer text) : IProgressReporter
{
    public void Report(ScriptFile script, string message) =>
        Console.WriteLine($"  [{script.Status,-9}] {message}");

    public void ReportMessage(string message) => Console.WriteLine(message);

    public void ReportSummary(ExecutionReport report) =>
        Console.WriteLine(text.Get("Summary", report.Executed, report.Errors, report.Elapsed.TotalSeconds));
}
