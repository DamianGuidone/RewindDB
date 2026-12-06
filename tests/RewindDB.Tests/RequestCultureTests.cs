using System.Globalization;
using RewindDB.Infrastructure.Localization;

namespace RewindDB.Tests;

/// <summary>
/// El localizador usado por la API resuelve la cultura en cada llamada, sin
/// estado compartido entre requests (UC-03, Fase 5).
/// </summary>
public class RequestCultureTests
{
    [Theory]
    [InlineData("es-AR", "Prueba expirada por inactividad y revertida")]
    [InlineData("en", "Trial expired due to inactivity and rolled back")]
    public void AmbientCultureTextLocalizer_UsaCurrentUICulture(string culture, string expected)
    {
        var previous = CultureInfo.CurrentUICulture;
        try
        {
            CultureInfo.CurrentUICulture = new CultureInfo(culture);
            Assert.Equal(expected, new AmbientCultureTextLocalizer().Get("Trial_Expired"));
        }
        finally
        {
            CultureInfo.CurrentUICulture = previous;
        }
    }

    [Fact]
    public void AmbientCultureTextLocalizer_InterpolaArgumentos()
    {
        var previous = CultureInfo.CurrentUICulture;
        try
        {
            CultureInfo.CurrentUICulture = new CultureInfo("en");
            Assert.Equal("ERROR: boom", new AmbientCultureTextLocalizer().Get("UiError", "boom"));
        }
        finally
        {
            CultureInfo.CurrentUICulture = previous;
        }
    }
}
