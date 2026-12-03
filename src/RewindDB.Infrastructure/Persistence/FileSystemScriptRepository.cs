using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Infrastructure.Persistence;

/// <summary>
/// Carga un árbol de carpetas de scripts y empareja cada apply con su rollback
/// por convención de sufijo '_VOLVER'. Las rutas son opacas para el dominio.
/// </summary>
public sealed class FileSystemScriptRepository : IScriptRepository
{
    public Task<ScriptGroup> LoadAsync(
        string scriptsFolder,
        string? rollbackFolder,
        CancellationToken cancellationToken)
    {
        if (!Directory.Exists(scriptsFolder))
            throw new DirectoryNotFoundException(scriptsFolder);

        var root = new ScriptGroup(new DirectoryInfo(scriptsFolder).Name, Path.GetFullPath(scriptsFolder));
        LoadDirectory(new DirectoryInfo(scriptsFolder), root, rollbackFolder, cancellationToken);
        return Task.FromResult(root);
    }

    private static void LoadDirectory(
        DirectoryInfo directory,
        ScriptGroup group,
        string? rollbackFolder,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var order = 0;

        foreach (var file in directory.GetFiles("*.sql").OrderBy(f => f.Name, StringComparer.OrdinalIgnoreCase))
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (file.Name.EndsWith("_VOLVER.sql", StringComparison.OrdinalIgnoreCase))
                continue;

            var script = new ScriptFile(file.FullName, order++);
            var rollback = FindRollback(file, rollbackFolder);
            if (rollback is not null)
            {
                script.RollbackPath = rollback;
                script.RollbackSelected = true;
            }
            group.AddScript(script);
        }

        foreach (var sub in directory.GetDirectories().OrderBy(d => d.Name, StringComparer.OrdinalIgnoreCase))
        {
            cancellationToken.ThrowIfCancellationRequested();
            var child = new ScriptGroup(sub.Name, sub.FullName, order++);
            group.AddSubgroup(child);
            LoadDirectory(sub, child, rollbackFolder, cancellationToken);
        }
    }

    private static string? FindRollback(FileInfo script, string? rollbackFolder)
    {
        var rollbackName = RollbackName(script.Name);
        var nextToIt = Path.Combine(script.DirectoryName!, rollbackName);
        if (File.Exists(nextToIt))
            return nextToIt;

        if (string.IsNullOrWhiteSpace(rollbackFolder))
            return null;

        var inFolder = Path.Combine(rollbackFolder, rollbackName);
        if (File.Exists(inFolder))
            return inFolder;

        return Directory.Exists(rollbackFolder)
            ? Directory.EnumerateFiles(rollbackFolder, rollbackName, SearchOption.AllDirectories).FirstOrDefault()
            : null;
    }

    private static string RollbackName(string scriptName)
    {
        var stem = Path.GetFileNameWithoutExtension(scriptName);
        return stem.EndsWith("_VOLVER", StringComparison.OrdinalIgnoreCase)
            ? $"{stem}.sql"
            : $"{stem}_VOLVER.sql";
    }

    public Task<string> ReadAsync(ScriptFile script, CancellationToken cancellationToken) =>
        File.ReadAllTextAsync(script.RelativePath, cancellationToken);

    public async Task SaveAsync(ScriptFile script, string content, CancellationToken cancellationToken) =>
        await File.WriteAllTextAsync(script.RelativePath, content, cancellationToken);

    public async Task<string> CreateRollbackAsync(ScriptFile script, string content, CancellationToken cancellationToken)
    {
        var path = Path.Combine(Path.GetDirectoryName(script.RelativePath)!, RollbackName(script.Name));
        await File.WriteAllTextAsync(path, content, cancellationToken);
        script.RollbackPath = path;
        return path;
    }
}
