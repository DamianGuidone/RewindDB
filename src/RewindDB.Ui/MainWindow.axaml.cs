using RewindDB.Domain.Ports;
using RewindDB.Infrastructure.Localization;
using Avalonia.Controls;

namespace RewindDB.Ui;

public partial class MainWindow : Window
{
    private ITextLocalizer _text = new ResourceTextLocalizer();

    public MainWindow()
    {
        InitializeComponent();

        LightButton.Click += (_, _) => SelectTheme(ThemeMode.Light);
        DarkButton.Click += (_, _) => SelectTheme(ThemeMode.Dark);
        ContrastButton.Click += (_, _) => SelectTheme(ThemeMode.HighContrast);
        LanguageButton.Click += (_, _) =>
        {
            _text = new ResourceTextLocalizer(_text.Culture == "en" ? "es-AR" : "en");
            Refresh();
        };

        Refresh();
    }

    private void SelectTheme(ThemeMode mode)
    {
        App.Themes.Set(mode);
        Refresh();
    }

    private void Refresh()
    {
        TitleText.Text = _text.Get("UiTitle");
        ThemeLabel.Text = $"{_text.Get("UiTheme")}: {App.Themes.Current}";
        LightButton.Content = _text.Get("UiLight");
        DarkButton.Content = _text.Get("UiDark");
        ContrastButton.Content = _text.Get("UiHighContrast");
        LanguageButton.Content = _text.Get("UiLanguage") + ": " + _text.Culture;
        HintText.Text = _text.Get("Summary", 0, 0, 0d);
    }
}
