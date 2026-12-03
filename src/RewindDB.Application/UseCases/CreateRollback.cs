using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Application.UseCases;

/// <summary>
/// Crea el archivo de rollback para un script, con el contenido que el usuario editó.
/// </summary>
public sealed class CreateRollback(IScriptRepository scripts)
{
    public Task<string> ExecuteAsync(
        ScriptFile script,
        string content,
        CancellationToken cancellationToken)
        => scripts.CreateRollbackAsync(script, content, cancellationToken);
}
