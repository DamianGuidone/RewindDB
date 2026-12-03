using ApplyDB.Application.Services;
using ApplyDB.Domain.Entities;
using ApplyDB.Domain.Ports;

namespace ApplyDB.Application.UseCases;

/// <summary>
/// Pide una sugerencia de rollback. Sólo propone: no escribe en la base
/// ni modifica el plan. La salida siempre se marca como no verificada.
/// </summary>
public sealed class SuggestRollback(
    IRollbackGeneratorResolver generators,
    IScriptRepository scripts)
{
    public async Task<RollbackSuggestion> ExecuteAsync(
        string scriptPath,
        string providerId,
        CancellationToken cancellationToken)
    {
        var generator = generators.Get(providerId);
        var content = await scripts.ReadAsync(new ScriptFile(scriptPath), cancellationToken);
        return await generator.SuggestAsync(RollbackPrompt.Sanitize(content), cancellationToken);
    }
}
