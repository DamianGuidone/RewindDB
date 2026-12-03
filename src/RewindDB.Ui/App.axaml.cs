using Avalonia;
using Avalonia.Controls.ApplicationLifetimes;
using Avalonia.Markup.Xaml;
using Avalonia.Styling;

namespace RewindDB.Ui;

public partial class App : Avalonia.Application
{
    private static readonly ThemeVariant HighContrastVariant = new("HighContrast", ThemeVariant.Dark);

    public static ThemeService Themes { get; } = new();

    public override void Initialize() => AvaloniaXamlLoader.Load(this);

    public override void OnFrameworkInitializationCompleted()
    {
        ApplyTheme(Themes.Current);
        Themes.Changed += ApplyTheme;

        if (ApplicationLifetime is IClassicDesktopStyleApplicationLifetime desktop)
            desktop.MainWindow = new MainWindow();

        base.OnFrameworkInitializationCompleted();
    }

    private static void ApplyTheme(ThemeMode mode)
    {
        if (Avalonia.Application.Current is null)
            return;

        Avalonia.Application.Current.RequestedThemeVariant = mode switch
        {
            ThemeMode.Light => ThemeVariant.Light,
            ThemeMode.HighContrast => HighContrastVariant,
            _ => ThemeVariant.Dark
        };
    }
}
