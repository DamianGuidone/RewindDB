using RewindDB.Domain.Entities;

namespace RewindDB.Application.Services;

/// <summary>
/// Convierte los cambios de un origen en archivos .sql que el plan existente
/// puede cargar sin cambios. Cada script conserva su origen para trazabilidad.
/// </summary>
public sealed class SourceChangeMaterializer
{
    public async Task<IReadOnlyList<ScriptFile>> MaterializeAsync(
        SourceChangeSet changeSet,
        string folder,
        CancellationToken cancellationToken)
    {
        Directory.CreateDirectory(folder);
        var result = new List<ScriptFile>();

        foreach (var change in changeSet.SqlChanges())
        {
            cancellationToken.ThrowIfCancellationRequested();
            var fileName = $"{result.Count + 1:0000}_{Path.GetFileName(change.Path)}";
            var fullPath = Path.Combine(folder, fileName);
            await File.WriteAllTextAsync(fullPath, change.Content, cancellationToken);
            result.Add(new ScriptFile(fullPath, result.Count) { Origin = change.Origin });
        }

        return result;
    }
}
