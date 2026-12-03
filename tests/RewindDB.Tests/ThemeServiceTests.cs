using RewindDB.Ui;

namespace RewindDB.Tests;

public class ThemeServiceTests
{
    [Fact]
    public void ArrancaEnOscuroYAlternaAClaro()
    {
        var service = new ThemeService();
        var notified = new List<ThemeMode>();
        service.Changed += mode => notified.Add(mode);

        Assert.Equal(ThemeMode.Dark, service.Current);

        service.Toggle();

        Assert.Equal(ThemeMode.Light, service.Current);
        Assert.Equal([ThemeMode.Light], notified);
    }

    [Fact]
    public void LosTresModosSePuedenSeleccionar()
    {
        var service = new ThemeService(ThemeMode.Light);
        var notified = new List<ThemeMode>();
        service.Changed += mode => notified.Add(mode);

        service.Set(ThemeMode.Dark);
        service.Set(ThemeMode.HighContrast);
        service.Set(ThemeMode.HighContrast); // sin cambio: no notifica

        Assert.Equal(ThemeMode.HighContrast, service.Current);
        Assert.Equal([ThemeMode.Dark, ThemeMode.HighContrast], notified);
    }
}
