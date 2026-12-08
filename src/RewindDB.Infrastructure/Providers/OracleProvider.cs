using System.Data.Common;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;
using Oracle.ManagedDataAccess.Client;

namespace RewindDB.Infrastructure.Providers;

public sealed class OracleProvider : IDbProvider
{
    public string Id => "oracle";
    public string DisplayName => "Oracle (PL/SQL)";

    public ProviderCapabilities Capabilities => new(
        SupportsTransactionalDdl: false,
        SupportsSavepoints: true,
        StatementTerminator: "/ ;",
        Notes: "DDL hace commit implícito. Bloques PL/SQL terminan con '/' en una línea sola.");

    public IReadOnlyList<string> Keywords =>
    [
        "SELECT", "FROM", "WHERE", "JOIN", "INSERT", "UPDATE", "DELETE", "CREATE", "ALTER",
        "DROP", "DECLARE", "BEGIN", "END", "COMMIT", "ROLLBACK", "MERGE", "SAVEPOINT"
    ];

    public IReadOnlyList<string> SplitStatements(string script) => StatementSplitter.SplitOracle(script);

    public async Task<IDbSession> OpenAsync(
        ConnectionProfile profile,
        string database,
        CancellationToken cancellationToken)
    {
        var dataSource = profile.Server.Contains('(')
            ? profile.Server
            : $"{profile.Server}/{profile.Database}";

        var user = profile.UserName ?? Environment.GetEnvironmentVariable("REWINDDB_DB_USER") ?? string.Empty;
        var password = Environment.GetEnvironmentVariable("REWINDDB_DB_PASSWORD") ?? string.Empty;
        var connectionString =
            $"Data Source={dataSource};User Id={user};Password={password};" +
            $"Connection Timeout={profile.LoginTimeoutSeconds}";

        var connection = new OracleConnection(connectionString);
        try
        {
            await connection.OpenAsync(cancellationToken);
            return new OracleSession(connection, profile.QueryTimeoutSeconds);
        }
        catch
        {
            await connection.DisposeAsync();
            throw;
        }
    }
}

public sealed class OracleSession : RelationalSessionBase
{
    public OracleSession(OracleConnection connection, int commandTimeout)
        : base(connection, commandTimeout)
    {
    }

    protected override string JournalCreateSql =>
        "BEGIN EXECUTE IMMEDIATE 'CREATE TABLE rewinddb_journal " +
        "(script_key varchar2(255) PRIMARY KEY, applied_at timestamp DEFAULT SYSTIMESTAMP NOT NULL)'; " +
        "EXCEPTION WHEN OTHERS THEN IF SQLCODE != -955 THEN RAISE; END IF; END;";

    protected override string JournalReadSql =>
        "SELECT TO_CHAR(applied_at) FROM rewinddb_journal WHERE script_key = :key";
    protected override string JournalListSql =>
        "SELECT script_key, TO_CHAR(applied_at) FROM rewinddb_journal ORDER BY applied_at, script_key";

    protected override string JournalWriteSql =>
        "MERGE INTO rewinddb_journal t USING (SELECT :key AS k FROM dual) s " +
        "ON (t.script_key = s.k) WHEN NOT MATCHED THEN INSERT (script_key) VALUES (s.k)";

    protected override string JournalDeleteSql => "DELETE FROM rewinddb_journal WHERE script_key = :key";

    protected override string JournalKeyParameter => ":key";

    protected override DbCommand CreateCommand(string sql, DbTransaction? transaction)
    {
        var command = new OracleCommand(sql, (OracleConnection)Connection);
        command.Transaction = (OracleTransaction?)transaction;
        return command;
    }
}
