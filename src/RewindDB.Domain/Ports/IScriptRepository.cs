using RewindDB.Domain.Entities;

namespace RewindDB.Domain.Ports;

/// <summary>
/// Acceso a los scripts en disco. Implementación: FileSystemScriptRepository.
/// </summary>
public interface IScriptRepository
{
    Task<ScriptGroup> LoadAsync(string scriptsFolder, string? rollbackFolder, CancellationToken cancellationToken);
    Task<string> ReadAsync(ScriptFile script, CancellationToken cancellationToken);
    Task SaveAsync(ScriptFile script, string content, CancellationToken cancellationToken);
    Task<string> CreateRollbackAsync(ScriptFile script, string content, CancellationToken cancellationToken);
}
