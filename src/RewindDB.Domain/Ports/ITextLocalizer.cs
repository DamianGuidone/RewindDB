namespace RewindDB.Domain.Ports;

/// <summary>
/// Textos de la interfaz. Ni el dominio ni los casos de uso escriben mensajes fijos.
/// </summary>
public interface ITextLocalizer
{
    string Culture { get; }
    string Get(string key, params object[] arguments);
}
