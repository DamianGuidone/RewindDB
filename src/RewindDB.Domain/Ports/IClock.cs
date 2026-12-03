namespace RewindDB.Domain.Ports;

/// <summary>
/// Reloj inyectable para medir tiempos y hacer tests deterministas.
/// Reemplaza los perf_counter dispersos del original.
/// </summary>
public interface IClock
{
    DateTimeOffset UtcNow { get; }
}
