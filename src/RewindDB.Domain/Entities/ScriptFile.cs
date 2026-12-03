namespace RewindDB.Domain.Entities;

/// <summary>
/// Un script a aplicar y su par de rollback opcional.
/// La ruta es relativa al conjunto de scripts: el dominio no sabe de sistemas de archivos.
/// </summary>
public sealed class ScriptFile
{
    public ScriptFile(string relativePath, int order = 0)
    {
        RelativePath = relativePath;
        Name = System.IO.Path.GetFileName(relativePath);
        Order = order;
    }

    public string RelativePath { get; }
    public string Name { get; }
    public int Order { get; set; }
    public bool Selected { get; set; } = true;
    public string? Origin { get; set; }
    public ScriptStatus Status { get; private set; } = ScriptStatus.Pending;
    public TimeSpan Elapsed { get; private set; }
    public string? Message { get; private set; }
    public string? RollbackPath { get; set; }
    public bool RollbackSelected { get; set; }
    public ScriptStatus RollbackStatus { get; private set; } = ScriptStatus.Pending;
    public TimeSpan RollbackElapsed { get; private set; }
    public string? RollbackMessage { get; private set; }

    public void MarkRunning() => Status = ScriptStatus.Running;

    public void MarkSuccess(TimeSpan elapsed)
    {
        Status = ScriptStatus.Success;
        Elapsed = elapsed;
        Message = "OK";
    }

    public void MarkError(TimeSpan elapsed, string message)
    {
        Status = ScriptStatus.Error;
        Elapsed = elapsed;
        Message = message;
    }

    public void MarkSkipped() => Status = ScriptStatus.Skipped;

    public void MarkCancelled() => Status = ScriptStatus.Cancelled;

    public void MarkRollbackSuccess(TimeSpan elapsed)
    {
        RollbackStatus = ScriptStatus.Success;
        RollbackElapsed = elapsed;
        RollbackMessage = "OK";
    }

    public void MarkRollbackError(string message)
    {
        RollbackStatus = ScriptStatus.Error;
        RollbackMessage = message;
    }

    public void Reset()
    {
        Status = ScriptStatus.Pending;
        Elapsed = TimeSpan.Zero;
        Message = null;
        RollbackStatus = ScriptStatus.Pending;
        RollbackMessage = null;
    }
}
