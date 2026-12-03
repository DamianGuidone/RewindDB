using System.Globalization;
using RewindDB.Domain.Ports;

namespace RewindDB.Application.Services;

/// <summary>
/// Localizador por defecto cuando el host no inyecta uno (tests, librería).
/// Devuelve la clave armada con los argumentos, sin depender de recursos.
/// </summary>
public sealed class PassthroughTextLocalizer : ITextLocalizer
{
    public string Culture => CultureInfo.CurrentUICulture.Name;

    public string Get(string key, params object[] arguments) =>
        arguments.Length == 0 ? key : string.Format(CultureInfo.InvariantCulture, key, arguments);
}
