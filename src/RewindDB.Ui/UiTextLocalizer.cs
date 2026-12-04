using RewindDB.Domain.Ports;

namespace RewindDB.Ui;

/// <summary>
/// Localizador de la UI. Envuelve al adaptador real (inyectado por el host) y permite
/// cambiar la cultura en caliente sin reconstruir los casos de uso que ya lo recibieron.
/// </summary>
public sealed class UiTextLocalizer(Func<string, ITextLocalizer> factory, string culture) : ITextLocalizer
{
    private ITextLocalizer _inner = factory(culture);

    public string Culture => _inner.Culture;

    public void Switch(string culture) => _inner = factory(culture);

    public string Get(string key, params object[] arguments) => _inner.Get(key, arguments);
}
