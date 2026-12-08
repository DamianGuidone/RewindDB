using System.Data.Common;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;
using Microsoft.Data.Sqlite;

namespace RewindDB.Infrastructure.Providers;

public sealed class SqliteProvider : IDbProvider
{
    public string Id => "sqlite";
    public string DisplayName => "SQLite";

    public ProviderCapabilities Capabilities => new(
        SupportsTransactionalDdl: true,
        SupportsSavepoints: true,
        StatementTerminator: ";",
        Notes: "Sin servidor. ':memory:' crea una base temporal ideal para probar y tirar atrás.");

    public IReadOnlyList<string> Keywords =>
    [
        "SELECT", "FROM", "WHERE", "JOIN", "INSERT", "UPDATE", "DELETE", "CREATE", "ALTER",
        "DROP", "BEGIN", "COMMIT", "ROLLBACK", "WITH", "PRAGMA"
    ];

    public IReadOnlyList<string> SplitStatements(string script) => StatementSplitter.SplitOnSemicolon(script);

    public async Task<IDbSession> OpenAsync(
        ConnectionProfile profile,
        string database,
        CancellationToken cancellationToken)
    {
        var dataSource = string.IsNullOrWhiteSpace(database) ? ":memory:" : database;
        var connection = new SqliteConnection($"Data Source={dataSource};Pooling=False");
        try
        {
            await connection.OpenAsync(cancellationToken);
            return new SqliteSession(connection, profile.QueryTimeoutSeconds);
        }
        catch
        {
            await connection.DisposeAsync();
            throw;
        }
    }
}

public sealed class SqliteSession : RelationalSessionBase
{
    public SqliteSession(SqliteConnection connection, int commandTimeout)
        : base(connection, commandTimeout)
    {
    }

    protected override string JournalCreateSql =>
        "CREATE TABLE IF NOT EXISTS rewinddb_journal " +
        "(script_key TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)";

    protected override string JournalReadSql =>
        "SELECT applied_at FROM rewinddb_journal WHERE script_key = @key";
    protected override string JournalListSql =>
        "SELECT script_key, applied_at FROM rewinddb_journal ORDER BY applied_at, script_key";

    protected override string JournalWriteSql =>
        "INSERT OR IGNORE INTO rewinddb_journal (script_key) VALUES (@key)";

    protected override string JournalDeleteSql => "DELETE FROM rewinddb_journal WHERE script_key = @key";

    protected override string JournalKeyParameter => "@key";

    protected override DbCommand CreateCommand(string sql, DbTransaction? transaction) =>
        new SqliteCommand(sql, (SqliteConnection)Connection, (SqliteTransaction?)transaction);
}
