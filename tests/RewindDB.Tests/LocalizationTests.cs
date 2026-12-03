using RewindDB.Infrastructure.Localization;

namespace RewindDB.Tests;

public class LocalizationTests
{
    [Fact]
    public void IdiomaPorDefectoEsEspañol()
    {
        var localizer = new ResourceTextLocalizer("es-AR");

        Assert.Equal("es-AR", localizer.Culture);
        Assert.Equal("Transacción confirmada.", localizer.Get("Confirmed"));
        Assert.Equal("Perfiles:", localizer.Get("ProfilesHeader"));
    }

    [Fact]
    public void ElInglesSeResuelveDesdeElResxSatelite()
    {
        var localizer = new ResourceTextLocalizer("en");

        Assert.Equal("Transaction committed.", localizer.Get("Confirmed"));
        Assert.Equal("Profiles:", localizer.Get("ProfilesHeader"));
    }

    [Fact]
    public void LosParametrosSeFormateanConCultureInvariant()
    {
        var localizer = new ResourceTextLocalizer("en");

        var summary = localizer.Get("Summary", 2, 0, 1.5);

        Assert.Contains("2", summary, StringComparison.Ordinal);
        Assert.Contains("1.50s", summary, StringComparison.Ordinal);
    }

    [Fact]
    public void UnaClaveInexistenteDevuelveLaClave()
    {
        Assert.Equal("ClaveInexistente", new ResourceTextLocalizer("es-AR").Get("ClaveInexistente"));
    }
}
