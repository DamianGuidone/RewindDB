using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Application.UseCases;

/// <summary>
/// Carga el árbol de scripts desde una carpeta, aplicando los enlaces de rollback.
/// </summary>
public sealed class LoadScripts(IScriptRepository repository)
{
    public Task<ScriptGroup> ExecuteAsync(
        string scriptsFolder,
        string? rollbackFolder,
        CancellationToken cancellationToken)
        => repository.LoadAsync(scriptsFolder, rollbackFolder, cancellationToken);
}
