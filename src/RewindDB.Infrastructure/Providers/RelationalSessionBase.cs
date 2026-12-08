using System.Data.Common;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Infrastructure.Providers;

/// <summary>
/// Implementación común de IDbSession sobre ADO.NET. Cada proveedor aporta
/// Connection, CreateCommand y el SQL del journal en su propio dialecto.
/// </summary>
public abstract class RelationalSessionBase : IDbSession
{
    private DbTransaction? _transaction;

    protected RelationalSessionBase(DbConnection connection, int commandTimeout)
    {
        Connection = connection;
        CommandTimeout = commandTimeout;
    }

    protected DbConnection Connection { get; }
    protected int CommandTimeout { get; }

    protected abstract string JournalCreateSql { get; }
    protected abstract string JournalReadSql { get; }
    protected abstract string JournalWriteSql { get; }
    protected abstract string JournalDeleteSql { get; }
    protected abstract string JournalListSql { get; }
    protected abstract string JournalKeyParameter { get; }
    protected abstract DbCommand CreateCommand(string sql, DbTransaction? transaction);

    public async Task VerifyAsync(CancellationToken cancellationToken)
    {
        using var command = Command(JournalCreateSql, null);
        await command.ExecuteNonQueryAsync(cancellationToken);
    }

    public async Task ExecuteAsync(string statement, CancellationToken cancellationToken)
    {
        _transaction ??= await Connection.BeginTransactionAsync(cancellationToken);
        using var command = Command(statement, _transaction);
        await command.ExecuteNonQueryAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<object?[]>> QueryAsync(string sql, CancellationToken cancellationToken) =>
        (await QueryWithColumnsAsync(sql, cancellationToken)).Rows;

    public async Task<DbQueryResult> QueryWithColumnsAsync(string sql, CancellationToken cancellationToken)
    {
        using var command = Command(sql, _transaction);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var columns = new string[reader.FieldCount];
        for (var i = 0; i < reader.FieldCount; i++)
        {
            columns[i] = reader.GetName(i);
        }

        var rows = new List<object?[]>();
        while (await reader.ReadAsync(cancellationToken))
        {
            var values = new object[reader.FieldCount];
            reader.GetValues(values);
            rows.Add(values);
        }

        return new DbQueryResult(columns, rows);
    }

    public async Task CommitAsync(CancellationToken cancellationToken)
    {
        if (_transaction is null) return;
        var transaction = _transaction;
        _transaction = null;
        await transaction.CommitAsync(cancellationToken);
        await transaction.DisposeAsync();
    }

    public async Task RollbackAsync(CancellationToken cancellationToken)
    {
        if (_transaction is null) return;
        var transaction = _transaction;
        _transaction = null;
        await transaction.RollbackAsync(cancellationToken);
        await transaction.DisposeAsync();
    }

    public async Task<string?> ReadJournalAsync(string scriptKey, CancellationToken cancellationToken)
    {
        _transaction ??= await Connection.BeginTransactionAsync(cancellationToken);
        using var command = Command(JournalReadSql, _transaction);
        AddKeyParameter(command, scriptKey);
        return (string?)await command.ExecuteScalarAsync(cancellationToken);
    }

    public async Task WriteJournalAsync(string scriptKey, CancellationToken cancellationToken)
    {
        _transaction ??= await Connection.BeginTransactionAsync(cancellationToken);
        using var command = Command(JournalWriteSql, _transaction);
        AddKeyParameter(command, scriptKey);
        await command.ExecuteNonQueryAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<JournalEntry>> ListJournalAsync(CancellationToken cancellationToken)
    {
        using (var create = Command(JournalCreateSql, null))
            await create.ExecuteNonQueryAsync(cancellationToken);

        using var command = Command(JournalListSql, null);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var entries = new List<JournalEntry>();
        while (await reader.ReadAsync(cancellationToken))
        {
            entries.Add(new JournalEntry(
                reader.GetValue(0)?.ToString() ?? string.Empty,
                reader.GetValue(1)?.ToString() ?? string.Empty));
        }

        return entries;
    }

    public async Task DeleteJournalAsync(string scriptKey, CancellationToken cancellationToken)
    {
        _transaction ??= await Connection.BeginTransactionAsync(cancellationToken);
        using var command = Command(JournalDeleteSql, _transaction);
        AddKeyParameter(command, scriptKey);
        await command.ExecuteNonQueryAsync(cancellationToken);
    }

    public async ValueTask DisposeAsync()
    {
        if (_transaction is not null)
        {
            await _transaction.DisposeAsync();
            _transaction = null;
        }
        await Connection.DisposeAsync();
    }

    private DbCommand Command(string sql, DbTransaction? transaction)
    {
        var command = CreateCommand(sql, transaction);
        command.CommandTimeout = CommandTimeout;
        return command;
    }

    private void AddKeyParameter(DbCommand command, string value)
    {
        var parameter = command.CreateParameter();
        parameter.ParameterName = JournalKeyParameter;
        parameter.Value = value;
        command.Parameters.Add(parameter);
    }
}
