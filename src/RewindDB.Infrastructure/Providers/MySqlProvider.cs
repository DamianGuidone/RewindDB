using System.Data.Common;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;
using MySqlConnector;

namespace RewindDB.Infrastructure.Providers;

/// <summary>
/// MySQL y MariaDB comparten driver y sintaxis; se distinguish por Id y etiqueta.
/// </summary>
public sealed class MySqlProvider : IDbProvider
{
    private readonly bool _mariaDb;

    public MySqlProvider(bool mariaDb = false) => _mariaDb = mariaDb;

    public string Id => _mariaDb ? "mariadb" : "mysql";
    public string DisplayName => _mariaDb ? "MariaDB" : "MySQL";

    public ProviderCapabilities Capabilities => new(
        SupportsTransactionalDdl: false,
        SupportsSavepoints: true,
        StatementTerminator: "; / DELIMITER",
        Notes: "DDL hace commit implícito: no se puede tirar atrás. La herramienta avisará.");

    public IReadOnlyList<string> Keywords =>
    [
        "SELECT", "FROM", "WHERE", "JOIN", "INSERT", "UPDATE", "DELETE", "CREATE", "ALTER",
        "DROP", "DELIMITER", "BEGIN", "COMMIT", "ROLLBACK", "WITH", "ON DUPLICATE KEY"
    ];

    public IReadOnlyList<string> SplitStatements(string script) => StatementSplitter.SplitOnDelimiter(script);

    public async Task<IDbSession> OpenAsync(
        ConnectionProfile profile,
        string database,
        CancellationToken cancellationToken)
    {
        var builder = new MySqlConnectionStringBuilder
        {
            Server = profile.Server,
            Database = string.IsNullOrWhiteSpace(database) ? profile.Database : database,
            UserID = profile.UserName ?? Environment.GetEnvironmentVariable("REWINDDB_DB_USER") ?? string.Empty,
            Password = Environment.GetEnvironmentVariable("REWINDDB_DB_PASSWORD") ?? string.Empty,
            ConnectionTimeout = (uint)profile.LoginTimeoutSeconds
        };

        var connection = new MySqlConnection(builder.ConnectionString);
        try
        {
            await connection.OpenAsync(cancellationToken);
            return new MySqlSession(connection, profile.QueryTimeoutSeconds);
        }
        catch
        {
            await connection.DisposeAsync();
            throw;
        }
    }
}

public sealed class MySqlSession : RelationalSessionBase
{
    public MySqlSession(MySqlConnection connection, int commandTimeout)
        : base(connection, commandTimeout)
    {
    }

    protected override string JournalCreateSql =>
        "CREATE TABLE IF NOT EXISTS rewinddb_journal " +
        "(script_key varchar(255) PRIMARY KEY, applied_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP)";

    protected override string JournalReadSql =>
        "SELECT CAST(applied_at AS CHAR) FROM rewinddb_journal WHERE script_key = @key";
    protected override string JournalListSql =>
        "SELECT script_key, CAST(applied_at AS CHAR) FROM rewinddb_journal ORDER BY applied_at, script_key";

    protected override string JournalWriteSql =>
        "INSERT IGNORE INTO rewinddb_journal (script_key) VALUES (@key)";

    protected override string JournalDeleteSql => "DELETE FROM rewinddb_journal WHERE script_key = @key";

    protected override string JournalKeyParameter => "@key";

    protected override DbCommand CreateCommand(string sql, DbTransaction? transaction) =>
        new MySqlCommand(sql, (MySqlConnection)Connection, (MySqlTransaction?)transaction);
}
