namespace RewindDB.Domain.Entities;

/// <summary>
/// Estado de un script dentro de un plan de ejecución.
/// Equivale al enum ScriptStatus del programa original, sin dependencias de UI.
/// </summary>
public enum ScriptStatus
{
    Pending,
    Running,
    Success,
    Error,
    Skipped,
    Cancelled
}
