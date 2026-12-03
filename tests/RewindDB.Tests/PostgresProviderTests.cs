using RewindDB.Infrastructure.Providers;

namespace RewindDB.Tests;

public class PostgresProviderTests
{
    private readonly PostgresProvider _provider = new();

    [Fact]
    public void SplitStatements_RespetaPuntoYComaDentroDeComillas()
    {
        var result = _provider.SplitStatements("SELECT 'a;b'; SELECT 2;");

        Assert.Equal(2, result.Count);
        Assert.Equal("SELECT 'a;b'", result[0]);
    }

    [Fact]
    public void SplitStatements_RespetaDollarQuotedStrings()
    {
        var result = _provider.SplitStatements("DO $$ BEGIN PERFORM 1; END $$; SELECT 2;");

        Assert.Equal(2, result.Count);
        Assert.Contains("END $$", result[0]);
    }

    [Fact]
    public void SplitStatements_IgnoraComentarios()
    {
        var result = _provider.SplitStatements("-- ; comentario\nSELECT 1;\n/* ; */ SELECT 2;");

        Assert.Equal(2, result.Count);
    }
}
