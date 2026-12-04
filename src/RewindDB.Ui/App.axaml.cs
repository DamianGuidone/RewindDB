using Avalonia;
using Avalonia.Controls.ApplicationLifetimes;
using Avalonia.Markup.Xaml;
using Avalonia.Styling;
using RewindDB.Infrastructure.Ai;
using RewindDB.Infrastructure.Localization;
using RewindDB.Infrastructure.Persistence;
using RewindDB.Infrastructure.Providers;
using RewindDB.Infrastructure.Sources;
using RewindDB.Infrastructure.Time;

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
        {
            // Composition root: los adaptadores concretos se crean aquí, nunca en MainWindow.
            var dependencies = new UiDependencies(
                SourceProviderRegistry.CreateDefault(),
                DbProviderRegistry.CreateDefault(),
                RollbackGeneratorResolver.CreateDefault(),
                new FileSystemScriptRepository(),
                new SystemClock(),
                new UiTextLocalizer(culture => new ResourceTextLocalizer(culture), "es-AR"));

            desktop.MainWindow = new MainWindow(dependencies);
        }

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
