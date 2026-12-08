using System.Data.Common;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;
using DuckDB.NET.Data;

namespace RewindDB.Infrastructure.Providers;

public sealed class DuckDbProvider : IDbProvider
{
    public string Id => "duckdb";
    public string DisplayName => "DuckDB";

    public ProviderCapabilities Capabilities => new(
        SupportsTransactionalDdl: true,
        SupportsSavepoints: true,
        StatementTerminator: ";",
        Notes: "En proceso, sin servidor. ':memory:' es ideal para probar consultas analíticas.");

    public IReadOnlyList<string> Keywords =>
    [
        "SELECT", "FROM", "WHERE", "JOIN", "INSERT", "UPDATE", "DELETE", "CREATE", "DROP",
        "WITH", "COPY", "READ_CSV", "PARQUET", "PIVOT"
    ];

    public IReadOnlyList<string> SplitStatements(string script) => StatementSplitter.SplitOnSemicolon(script);

    public async Task<IDbSession> OpenAsync(
        ConnectionProfile profile,
        string database,
        CancellationToken cancellationToken)
    {
        var dataSource = string.IsNullOrWhiteSpace(database) ? ":memory:" : database;
        var connection = new DuckDBConnection($"Data Source={dataSource}");
        try
        {
            await connection.OpenAsync(cancellationToken);
            return new DuckDbSession(connection, profile.QueryTimeoutSeconds);
        }
        catch
        {
            await connection.DisposeAsync();
            throw;
        }
    }
}

public sealed class DuckDbSession : RelationalSessionBase
{
    public DuckDbSession(DuckDBConnection connection, int commandTimeout)
        : base(connection, commandTimeout)
    {
    }

    protected override string JournalCreateSql =>
        "CREATE TABLE IF NOT EXISTS rewinddb_journal " +
        "(script_key VARCHAR PRIMARY KEY, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)";

    protected override string JournalReadSql =>
        "SELECT CAST(applied_at AS VARCHAR) FROM rewinddb_journal WHERE script_key = @key";
    protected override string JournalListSql =>
        "SELECT script_key, CAST(applied_at AS VARCHAR) FROM rewinddb_journal ORDER BY applied_at, script_key";

    protected override string JournalWriteSql =>
        "INSERT OR IGNORE INTO rewinddb_journal (script_key) VALUES (@key)";

    protected override string JournalDeleteSql => "DELETE FROM rewinddb_journal WHERE script_key = @key";

    protected override string JournalKeyParameter => "@key";

    protected override DbCommand CreateCommand(string sql, DbTransaction? transaction)
    {
        var command = new DuckDBCommand(sql, (DuckDBConnection)Connection);
        command.Transaction = (DuckDBTransaction?)transaction;
        return command;
    }
}
