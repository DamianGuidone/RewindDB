using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Tests.Fakes;

public sealed class FakeProvider : IDbProvider
{
    private readonly bool _transactionalDdl;

    public FakeProvider(bool transactionalDdl = true) => _transactionalDdl = transactionalDdl;

    public string Id => "fake";
    public string DisplayName => "Fake";
    public ProviderCapabilities Capabilities => new(_transactionalDdl, true, ";", "Proveedor de tests");
    public IReadOnlyList<string> Keywords => [];
    public int OpenCount { get; private set; }
    public FakeSession Session { get; } = new();

    public IReadOnlyList<string> SplitStatements(string script) =>
        script.Split(';', StringSplitOptions.RemoveEmptyEntries)
            .Select(s => s.Trim())
            .ToArray();

    public Task<IDbSession> OpenAsync(ConnectionProfile profile, string database, CancellationToken cancellationToken)
    {
        OpenCount++;
        return Task.FromResult<IDbSession>(Session);
    }
}

public sealed class FakeSession : IDbSession
{
    public List<string> Statements { get; } = [];
    public HashSet<string> Journal { get; } = new(StringComparer.OrdinalIgnoreCase);
    public int Commits { get; private set; }
    public int Rollbacks { get; private set; }

    public Task VerifyAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    public Task ExecuteAsync(string statement, CancellationToken cancellationToken)
    {
        if (statement.Contains("BOOM", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("falló la ejecución");
        Statements.Add(statement);
        return Task.CompletedTask;
    }

    public Dictionary<string, IReadOnlyList<object?[]>> QueryResults { get; } = new();

    public Dictionary<string, IReadOnlyList<string>> QueryColumnResults { get; } = new();

    public Task<IReadOnlyList<object?[]>> QueryAsync(string sql, CancellationToken cancellationToken) =>
        Task.FromResult(QueryResults.TryGetValue(sql, out var rows)
            ? rows
            : Array.Empty<object?[]>());

    public Task<DbQueryResult> QueryWithColumnsAsync(string sql, CancellationToken cancellationToken)
    {
        var rows = QueryResults.TryGetValue(sql, out var found)
            ? found
            : Array.Empty<object?[]>();
        IReadOnlyList<string> columns = QueryColumnResults.TryGetValue(sql, out var named)
            ? named
            : Enumerable.Range(1, rows.FirstOrDefault()?.Length ?? 0)
                .Select(i => $"col{i}")
                .ToArray();
        return Task.FromResult(new DbQueryResult(columns, rows));
    }

    public Task CommitAsync(CancellationToken cancellationToken)
    {
        Commits++;
        return Task.CompletedTask;
    }

    public Task RollbackAsync(CancellationToken cancellationToken)
    {
        Rollbacks++;
        return Task.CompletedTask;
    }

    public Task<string?> ReadJournalAsync(string scriptKey, CancellationToken cancellationToken) =>
        Task.FromResult(Journal.Contains(scriptKey) ? "aplicado" : null);

    public Task WriteJournalAsync(string scriptKey, CancellationToken cancellationToken)
    {
        Journal.Add(scriptKey);
        return Task.CompletedTask;
    }

    public Task DeleteJournalAsync(string scriptKey, CancellationToken cancellationToken)
    {
        Journal.Remove(scriptKey);
        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<JournalEntry>> ListJournalAsync(CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<JournalEntry>>(
            Journal.Select(key => new JournalEntry(key, "2026-01-01")).ToArray());

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;
}
