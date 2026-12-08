using System.Data.Common;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;
using Npgsql;

namespace RewindDB.Infrastructure.Providers;

public class PostgresProvider : IDbProvider
{
    public virtual string Id => "postgresql";
    public virtual string DisplayName => "PostgreSQL";

    public virtual ProviderCapabilities Capabilities => new(
        SupportsTransactionalDdl: true,
        SupportsSavepoints: true,
        StatementTerminator: ";",
        Notes: "DDL transaccional. Soporta strings $$ y ON CONFLICT para el journal.");

    public virtual IReadOnlyList<string> Keywords =>
    [
        "SELECT", "FROM", "WHERE", "JOIN", "INSERT", "UPDATE", "DELETE", "CREATE", "ALTER",
        "DROP", "BEGIN", "COMMIT", "ROLLBACK", "WITH", "RETURNING", "ON CONFLICT"
    ];

    public IReadOnlyList<string> SplitStatements(string script) => StatementSplitter.SplitOnSemicolon(script);

    public async Task<IDbSession> OpenAsync(
        ConnectionProfile profile,
        string database,
        CancellationToken cancellationToken)
    {
        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = profile.Server,
            Database = string.IsNullOrWhiteSpace(database) ? profile.Database : database,
            Username = profile.UserName ?? Environment.GetEnvironmentVariable("REWINDDB_DB_USER") ?? string.Empty,
            Password = Environment.GetEnvironmentVariable("REWINDDB_DB_PASSWORD") ?? string.Empty,
            Timeout = profile.LoginTimeoutSeconds,
            CommandTimeout = profile.QueryTimeoutSeconds,
            SslMode = profile.Encrypt ? SslMode.Require : SslMode.Disable
        };

        var connection = new NpgsqlConnection(builder.ConnectionString);
        try
        {
            await connection.OpenAsync(cancellationToken);
            return new PostgresSession(connection, builder.CommandTimeout);
        }
        catch
        {
            await connection.DisposeAsync();
            throw;
        }
    }
}

public sealed class PostgresSession : RelationalSessionBase
{
    public PostgresSession(NpgsqlConnection connection, int commandTimeout)
        : base(connection, commandTimeout)
    {
    }

    protected override string JournalCreateSql =>
        "CREATE TABLE IF NOT EXISTS rewinddb_journal " +
        "(script_key text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())";

    protected override string JournalReadSql =>
        "SELECT applied_at::text FROM rewinddb_journal WHERE script_key = @key";
    protected override string JournalListSql =>
        "SELECT script_key, applied_at::text FROM rewinddb_journal ORDER BY applied_at, script_key";

    protected override string JournalWriteSql =>
        "INSERT INTO rewinddb_journal (script_key) VALUES (@key) ON CONFLICT (script_key) DO NOTHING";

    protected override string JournalDeleteSql => "DELETE FROM rewinddb_journal WHERE script_key = @key";

    protected override string JournalKeyParameter => "@key";

    protected override DbCommand CreateCommand(string sql, DbTransaction? transaction) =>
        new NpgsqlCommand(sql, (NpgsqlConnection)Connection, (NpgsqlTransaction?)transaction);
}
