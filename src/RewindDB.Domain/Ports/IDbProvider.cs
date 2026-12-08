using RewindDB.Domain.Entities;

namespace RewindDB.Domain.Ports;

/// <summary>
/// Un proveedor de motor de base de datos. Cada motor se agrega como adaptador
/// sin tocar el dominio ni los casos de uso.
/// </summary>
public interface IDbProvider
{
    string Id { get; }
    string DisplayName { get; }
    ProviderCapabilities Capabilities { get; }
    IReadOnlyList<string> Keywords { get; }

    /// <summary>Separa sentencias según la sintaxis del motor (GO, ;, /, DELIMITER).</summary>
    IReadOnlyList<string> SplitStatements(string script);

    Task<IDbSession> OpenAsync(ConnectionProfile profile, string database, CancellationToken cancellationToken);
}

/// <summary>
/// Sesión de ejecución. El dominio decide qué ejecutar; el proveedor cómo.
/// </summary>
public interface IDbSession : IAsyncDisposable
{
    Task VerifyAsync(CancellationToken cancellationToken);
    Task ExecuteAsync(string statement, CancellationToken cancellationToken);
    Task<IReadOnlyList<object?[]>> QueryAsync(string sql, CancellationToken cancellationToken);
    /// <summary>UC-31: como QueryAsync pero conservando los nombres de columna.</summary>
    Task<DbQueryResult> QueryWithColumnsAsync(string sql, CancellationToken cancellationToken);
    Task CommitAsync(CancellationToken cancellationToken);
    Task RollbackAsync(CancellationToken cancellationToken);
    Task<string?> ReadJournalAsync(string scriptKey, CancellationToken cancellationToken);
    Task WriteJournalAsync(string scriptKey, CancellationToken cancellationToken);
    Task DeleteJournalAsync(string scriptKey, CancellationToken cancellationToken);
    Task<IReadOnlyList<JournalEntry>> ListJournalAsync(CancellationToken cancellationToken);
}
