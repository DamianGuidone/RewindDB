using System.Globalization;
using System.Resources;
using RewindDB.Domain.Ports;

namespace RewindDB.Infrastructure.Localization;

/// <summary>
/// Localizador que resuelve la cultura en cada llamada desde CurrentUICulture.
/// Permite que un host con varios requests (la API) sirva mensajes en el idioma
/// de cada uno sin compartir un singleton con cultura fija. La CLI y los tests
/// pueden seguir usando <see cref="ResourceTextLocalizer"/>.
/// </summary>
public sealed class AmbientCultureTextLocalizer : ITextLocalizer
{
    private static readonly ResourceManager Manager =
        new("RewindDB.Infrastructure.Localization.Messages", typeof(AmbientCultureTextLocalizer).Assembly);

    public string Culture => CultureInfo.CurrentUICulture.Name;

    public string Get(string key, params object[] arguments)
    {
        var template = Manager.GetString(key, CultureInfo.CurrentUICulture) ?? key;
        return arguments.Length == 0
            ? template
            : string.Format(CultureInfo.InvariantCulture, template, arguments);
    }
}
