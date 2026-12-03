namespace RewindDB.Domain.Entities;

/// <summary>
/// Proyecto de despliegue: qué perfil, qué base, dónde están los scripts y cómo
/// se emparejan con sus rollbacks. Equivale a DeployProject, con ProviderId agregado.
/// </summary>
public sealed class DeploymentProject
{
    public DeploymentProject(string name)
    {
        Name = name;
    }

    public string Name { get; }
    public string ConnectionProfileName { get; set; } = string.Empty;
    public string Database { get; set; } = string.Empty;
    public string ScriptsFolder { get; set; } = string.Empty;
    public string RollbackFolder { get; set; } = string.Empty;
    public string LogsFolder { get; set; } = string.Empty;
    public bool Enabled { get; set; } = true;
    public Dictionary<string, string> RollbackLinks { get; } = new(StringComparer.OrdinalIgnoreCase);

    public void LinkRollback(string scriptPath, string rollbackPath)
        => RollbackLinks[scriptPath] = rollbackPath;

    public void UnlinkRollback(string scriptPath)
        => RollbackLinks.Remove(scriptPath);
}
