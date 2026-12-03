using System.Data.Common;
using ApplyDB.Domain.Entities;
using ApplyDB.Domain.Ports;
using FirebirdSql.Data.FirebirdClient;

namespace ApplyDB.Infrastructure.Providers;

public sealed class FirebirdProvider : IDbProvider
{
    public string Id => "firebird";
    public string DisplayName => "Firebird";

    public ProviderCapabilities Capabilities => new(
        SupportsTransactionalDdl: true,
        SupportsSavepoints: true,
        StatementTerminator: ";",
        Notes: "DDL transaccional en versiones modernas; verificar en el servidor destino.");

    public IReadOnlyList<string> Keywords =>
    [
        "SELECT", "FROM", "WHERE", "JOIN", "INSERT", "UPDATE", "DELETE", "CREATE", "ALTER",
        "DROP", "EXECUTE BLOCK", "GENERATOR", "COMMIT", "ROLLBACK"
    ];

    public IReadOnlyList<string> SplitStatements(string script) => StatementSplitter.SplitOnSemicolon(script);

    public async Task<IDbSession> OpenAsync(
        ConnectionProfile profile,
        string database,
        CancellationToken cancellationToken)
    {
        var builder = new FbConnectionStringBuilder
        {
            DataSource = profile.Server,
            Database = string.IsNullOrWhiteSpace(database) ? profile.Database : database,
            UserID = profile.UserName ?? Environment.GetEnvironmentVariable("APPLYDB_DB_USER") ?? string.Empty,
            Password = Environment.GetEnvironmentVariable("APPLYDB_DB_PASSWORD") ?? string.Empty,
            Port = 3050
        };

        var connection = new FbConnection(builder.ConnectionString);
        try
        {
            await connection.OpenAsync(cancellationToken);
            return new FirebirdSession(connection, profile.QueryTimeoutSeconds);
        }
        catch
        {
            await connection.DisposeAsync();
            throw;
        }
    }
}

public sealed class FirebirdSession : RelationalSessionBase
{
    public FirebirdSession(FbConnection connection, int commandTimeout)
        : base(connection, commandTimeout)
    {
    }

    protected override string JournalCreateSql =>
        "EXECUTE BLOCK AS BEGIN " +
        "IF (NOT EXISTS(SELECT 1 FROM RDB$RELATIONS WHERE RDB$RELATION_NAME = 'APPLYDB_JOURNAL')) THEN " +
        "BEGIN EXECUTE STATEMENT " +
        "'CREATE TABLE APPLYDB_JOURNAL (SCRIPT_KEY VARCHAR(255) NOT NULL PRIMARY KEY, " +
        "APPLIED_AT TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)'; END END";

    protected override string JournalReadSql =>
        "SELECT APPLIED_AT FROM APPLYDB_JOURNAL WHERE SCRIPT_KEY = @key";

    protected override string JournalWriteSql =>
        "UPDATE OR INSERT INTO APPLYDB_JOURNAL (SCRIPT_KEY) VALUES (@key) MATCHING (SCRIPT_KEY)";

    protected override string JournalDeleteSql => "DELETE FROM APPLYDB_JOURNAL WHERE SCRIPT_KEY = @key";

    protected override string JournalKeyParameter => "@key";

    protected override DbCommand CreateCommand(string sql, DbTransaction? transaction) =>
        new FbCommand(sql, (FbConnection)Connection, (FbTransaction?)transaction);
}
