using System.Globalization;
using System.Resources;
using RewindDB.Domain.Ports;

namespace RewindDB.Infrastructure.Localization;

/// <summary>
/// Localizador basado en .resx. La cultura por defecto es es-AR; se puede
/// cambiar con REWINDDB_CULTURE o --culture.
/// </summary>
public sealed class ResourceTextLocalizer : ITextLocalizer
{
    private static readonly ResourceManager Manager =
        new("RewindDB.Infrastructure.Localization.Messages", typeof(ResourceTextLocalizer).Assembly);

    public ResourceTextLocalizer(string? culture = null)
    {
        Culture = culture ?? Environment.GetEnvironmentVariable("REWINDDB_CULTURE") ?? "es-AR";
    }

    public string Culture { get; }

    public string Get(string key, params object[] arguments)
    {
        var template = Manager.GetString(key, new CultureInfo(Culture)) ?? key;
        return arguments.Length == 0
            ? template
            : string.Format(CultureInfo.InvariantCulture, template, arguments);
    }
}
