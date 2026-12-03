using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Tests.Fakes;

public sealed class FakeScripts : IScriptRepository
{
    public Dictionary<string, string> Contents { get; } = new(StringComparer.OrdinalIgnoreCase);

    public Task<ScriptGroup> LoadAsync(string scriptsFolder, string? rollbackFolder, CancellationToken cancellationToken)
        => throw new NotImplementedException();

    public Task<string> ReadAsync(ScriptFile script, CancellationToken cancellationToken)
        => Task.FromResult(Contents.TryGetValue(script.RelativePath, out var content) ? content : string.Empty);

    public Task SaveAsync(ScriptFile script, string content, CancellationToken cancellationToken)
    {
        Contents[script.RelativePath] = content;
        return Task.CompletedTask;
    }

    public Task<string> CreateRollbackAsync(ScriptFile script, string content, CancellationToken cancellationToken)
    {
        var path = $"{script.Name}_VOLVER.sql";
        Contents[path] = content;
        return Task.FromResult(path);
    }
}
