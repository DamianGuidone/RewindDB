namespace RewindDB.Ui;

public enum ThemeMode
{
    Light,
    Dark,
    HighContrast
}

/// <summary>
/// Estado del tema, separado de Avalonia para poder testearlo sin UI.
/// La aplicación suscribe Changed y aplica el ThemeVariant correspondiente.
/// </summary>
public sealed class ThemeService
{
    public ThemeService(ThemeMode initial = ThemeMode.Dark) => Current = initial;

    public ThemeMode Current { get; private set; }

    public event Action<ThemeMode>? Changed;

    public void Set(ThemeMode mode)
    {
        if (Current == mode)
            return;
        Current = mode;
        Changed?.Invoke(mode);
    }

    public void Toggle() => Set(Current == ThemeMode.Dark ? ThemeMode.Light : ThemeMode.Dark);
}
