using ApplyDB.Domain.Entities;
using ApplyDB.Domain.Ports;

namespace ApplyDB.Tests.Fakes;

public sealed class FakeReporter : IProgressReporter
{
    public List<string> Messages { get; } = [];
    public ExecutionReport? Summary { get; private set; }

    public void Report(ScriptFile script, string message) => Messages.Add(message);

    public void ReportMessage(string message) => Messages.Add(message);

    public void ReportSummary(ExecutionReport report) => Summary = report;
}
