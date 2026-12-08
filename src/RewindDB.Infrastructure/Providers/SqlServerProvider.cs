using System.Data.Common;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;
using Microsoft.Data.SqlClient;

namespace RewindDB.Infrastructure.Providers;

public sealed class SqlServerProvider : IDbProvider
{
    public string Id => "sql-server";
    public string DisplayName => "SQL Server";

    public ProviderCapabilities Capabilities => new(
        SupportsTransactionalDdl: true,
        SupportsSavepoints: true,
        StatementTerminator: "GO",
        Notes: "DDL transaccional en general; revisar tempdb, FULL TEXT y replicación.");

    public IReadOnlyList<string> Keywords =>
    [
        "SELECT", "FROM", "WHERE", "JOIN", "INSERT", "UPDATE", "DELETE", "CREATE", "ALTER",
        "DROP", "GO", "BEGIN", "COMMIT", "ROLLBACK", "WITH", "MERGE", "OUTPUT"
    ];

    public IReadOnlyList<string> SplitStatements(string script) => StatementSplitter.SplitOnGo(script);

    public async Task<IDbSession> OpenAsync(
        ConnectionProfile profile,
        string database,
        CancellationToken cancellationToken)
    {
        var integrated = profile.Authentication == AuthenticationMode.Integrated;
        var builder = new SqlConnectionStringBuilder
        {
            DataSource = profile.Server,
            InitialCatalog = string.IsNullOrWhiteSpace(database) ? profile.Database : database,
            IntegratedSecurity = integrated,
            Encrypt = profile.Encrypt,
            TrustServerCertificate = profile.TrustServerCertificate,
            ConnectTimeout = profile.LoginTimeoutSeconds
        };

        if (!integrated)
        {
            builder.UserID = profile.UserName ?? Environment.GetEnvironmentVariable("REWINDDB_DB_USER") ?? string.Empty;
            builder.Password = Environment.GetEnvironmentVariable("REWINDDB_DB_PASSWORD") ?? string.Empty;
        }

        var connection = new SqlConnection(builder.ConnectionString);
        try
        {
            await connection.OpenAsync(cancellationToken);
            return new SqlServerSession(connection, profile.QueryTimeoutSeconds);
        }
        catch
        {
            await connection.DisposeAsync();
            throw;
        }
    }
}

public sealed class SqlServerSession : RelationalSessionBase
{
    public SqlServerSession(SqlConnection connection, int commandTimeout)
        : base(connection, commandTimeout)
    {
    }

    protected override string JournalCreateSql =>
        "IF OBJECT_ID(N'rewinddb_journal', N'U') IS NULL " +
        "CREATE TABLE rewinddb_journal (script_key nvarchar(400) PRIMARY KEY, " +
        "applied_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME())";

    protected override string JournalReadSql =>
        "SELECT CONVERT(nvarchar(50), applied_at) FROM rewinddb_journal WHERE script_key = @key";
    protected override string JournalListSql =>
        "SELECT script_key, CONVERT(nvarchar(50), applied_at) FROM rewinddb_journal ORDER BY applied_at, script_key";

    protected override string JournalWriteSql =>
        "IF NOT EXISTS (SELECT 1 FROM rewinddb_journal WHERE script_key = @key) " +
        "INSERT INTO rewinddb_journal (script_key) VALUES (@key)";

    protected override string JournalDeleteSql => "DELETE FROM rewinddb_journal WHERE script_key = @key";

    protected override string JournalKeyParameter => "@key";

    protected override DbCommand CreateCommand(string sql, DbTransaction? transaction) =>
        new SqlCommand(sql, (SqlConnection)Connection, (SqlTransaction?)transaction);
}
