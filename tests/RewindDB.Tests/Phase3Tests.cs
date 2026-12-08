using RewindDB.Application.Services;
using RewindDB.Domain.Entities;
using RewindDB.Infrastructure.Localization;
using RewindDB.Infrastructure.Security;
using RewindDB.Infrastructure.Sources;
using RewindDB.Tests.Fakes;

namespace RewindDB.Tests;

/// <summary>UC-03, Fase 3: rutas permitidas, fábrica de orígenes y TTL de trials.</summary>
public class Phase3Tests
{
    [Fact]
    public void PoliticaDeRutas_AceptaDentroYRechazaFueraOPrefijoSimilar()
    {
        var root = Path.Combine(Path.GetTempPath(), $"rewind-path-{Guid.NewGuid():N}");
        var sibling = root + "-otro";
        try
        {
            Directory.CreateDirectory(Path.Combine(root, "sql"));
            Directory.CreateDirectory(sibling);
            var inside = Path.Combine(root, "sql", "uno.sql");
            var outside = Path.Combine(sibling, "dos.sql");
            File.WriteAllText(inside, "SELECT 1;");
            File.WriteAllText(outside, "SELECT 2;");

            var policy = new AllowedPathPolicy([root]);

            Assert.False(policy.UsingDefaults);
            Assert.True(policy.IsAllowed(inside));
            Assert.False(policy.IsAllowed(outside));
            Assert.Equal(Path.GetFullPath(inside), policy.Require(inside, ".sql"));
            Assert.Throws<UnauthorizedAccessException>(() => policy.Require(outside, ".sql"));
            Assert.Throws<ArgumentException>(() => policy.Require(Path.Combine(root, "nota.txt"), ".sql"));
        }
        finally
        {
            if (Directory.Exists(root)) Directory.Delete(root, recursive: true);
            if (Directory.Exists(sibling)) Directory.Delete(sibling, recursive: true);
        }
    }

    [Fact]
    public void PoliticaDeRutas_SinConfiguracionRecorreLasUnidadesLocales()
    {
        var policy = new AllowedPathPolicy();

        Assert.True(policy.UsingDefaults);
        Assert.True(policy.Roots.Count >= 2);
        Assert.True(policy.IsAllowed(Path.Combine(Directory.GetCurrentDirectory(), "scripts", "uno.sql")));
        Assert.True(policy.IsAllowed(Path.Combine(Path.GetTempPath(), "uno.sql")));
        // UC-36: la raíz del filesystem local está permitida por defecto.
        var fsRoot = Path.GetPathRoot(Directory.GetCurrentDirectory());
        Assert.False(string.IsNullOrEmpty(fsRoot));
        Assert.Contains(policy.Roots, r => r.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar)
            .Equals(fsRoot.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar), StringComparison.OrdinalIgnoreCase));
        Assert.True(policy.IsAllowed(Path.Combine(fsRoot!, "scripts", "uno.sql")));
        Assert.False(policy.IsAllowed(null));
    }

    [Theory]
    [InlineData("azure", "azure-shelveset")]
    [InlineData("azure-shelveset", "azure-shelveset")]
    [InlineData("github", "github-branch")]
    [InlineData("github-branch", "github-branch")]
    [InlineData("github-pr", "github-pr")]
    [InlineData("azure-pr", "azure-git-pr")]
    [InlineData("azure-git-pr", "azure-git-pr")]
    [InlineData("gitlab", "gitlab-mr")]
    [InlineData("gitlab-mr", "gitlab-mr")]
    [InlineData("git", "git-local")]
    [InlineData("git-local", "git-local")]
    public void FábricaDeOrígenes_AceptaIdsCanónicosYAliasDeLaCli(string id, string esperado)
    {
        var provider = new SourceProviderFactory().Create(id);

        Assert.Equal(esperado, provider.Id);
        Assert.False(string.IsNullOrWhiteSpace(provider.DisplayName));
    }

    [Fact]
    public void FábricaDeOrígenes_NoAceptaSecretosEnOpcionesYRechazaIdsDesconocidos()
    {
        var properties = typeof(SourceProviderOptions)
            .GetProperties()
            .Select(p => p.Name)
            .ToArray();

        Assert.DoesNotContain(properties, name =>
            name.Contains("token", StringComparison.OrdinalIgnoreCase) ||
            name.Contains("password", StringComparison.OrdinalIgnoreCase));
        Assert.Throws<ArgumentException>(() => new SourceProviderFactory().Create("origen-inexistente"));
    }

    [Fact]
    public async Task Ttl_HeartbeatRenuevaActividadYExpiracionRevierteLaSesion()
    {
        var clock = new FakeClock();
        var provider = new FakeProvider();
        var reporter = new FakeReporter();
        var service = new TrialService(
            new FakeResolver(provider), clock, reporter, new ResourceTextLocalizer("es-AR"));
        var trial = await service.BeginAsync(
            "fake", new ConnectionProfile("perfil", "fake", "servidor"), "db", CancellationToken.None);

        Assert.Equal(clock.UtcNow, trial.LastActivityAt);

        clock.UtcNow = clock.UtcNow.AddMinutes(4);
        service.Touch(trial.Id);
        clock.UtcNow = clock.UtcNow.AddMinutes(2); // 6 min desde inicio, 2 desde el heartbeat

        Assert.Equal(0, await service.ExpireIdleAsync(TimeSpan.FromMinutes(5), CancellationToken.None));

        clock.UtcNow = clock.UtcNow.AddMinutes(5);
        Assert.Equal(1, await service.ExpireIdleAsync(TimeSpan.FromMinutes(5), CancellationToken.None));
        Assert.Equal(TrialStatus.RolledBack, trial.Status);
        Assert.Equal(1, provider.Session.Rollbacks);
        Assert.Throws<KeyNotFoundException>(() => service.Get(trial.Id));
        Assert.Contains(reporter.Messages, m => m.Contains("expirada", StringComparison.Ordinal));
    }

    [Fact]
    public async Task Ttl_EjecutarSentenciasTambienRenuevaActividad()
    {
        var clock = new FakeClock();
        var service = new TrialService(new FakeResolver(new FakeProvider()), clock, new FakeReporter());
        var trial = await service.BeginAsync(
            "fake", new ConnectionProfile("perfil", "fake", "servidor"), "db", CancellationToken.None);

        clock.UtcNow = clock.UtcNow.AddMinutes(10);
        await service.ExecuteAsync(trial.Id, "SELECT 1;", CancellationToken.None);

        Assert.Equal(clock.UtcNow, trial.LastActivityAt);
        Assert.Equal(0, await service.ExpireIdleAsync(TimeSpan.FromMinutes(5), CancellationToken.None));
    }
}
