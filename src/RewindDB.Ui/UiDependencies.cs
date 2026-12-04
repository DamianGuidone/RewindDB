using RewindDB.Domain.Ports;

namespace RewindDB.Ui;

/// <summary>
/// Dependencias que el host inyecta en la ventana. La UI conoce Application y puertos
/// del dominio; la composición de adaptadores de Infrastructure ocurre en <see cref="App"/>.
/// </summary>
public sealed record UiDependencies(
    ISourceProviderResolver Sources,
    IDbProviderResolver Engines,
    IRollbackGeneratorResolver Generators,
    IScriptRepository Scripts,
    IClock Clock,
    UiTextLocalizer Text);
