using RewindDB.Domain.Entities;
using RewindDB.Infrastructure.Persistence;

namespace RewindDB.Tests;

public class RepositoryTests
{
    [Fact]
    public async Task CargaArbolYEmparejaRollbackPorSufijo()
    {
        var root = Path.Combine(Path.GetTempPath(), $"rewind-repo-{Guid.NewGuid():N}");
        try
        {
            Directory.CreateDirectory(Path.Combine(root, "scripts", "sub"));
            await File.WriteAllTextAsync(Path.Combine(root, "scripts", "01_create.sql"), "CREATE TABLE a (id int);");
            await File.WriteAllTextAsync(Path.Combine(root, "scripts", "01_create_VOLVER.sql"), "DROP TABLE a;");
            await File.WriteAllTextAsync(Path.Combine(root, "scripts", "sub", "02_insert.sql"), "INSERT INTO a VALUES (1);");

            var repository = new FileSystemScriptRepository();
            var group = await repository.LoadAsync(Path.Combine(root, "scripts"), null, CancellationToken.None);
            var all = group.AllScripts().ToArray();

            Assert.Equal(2, all.Length);
            Assert.Equal("01_create.sql", all[0].Name);
            Assert.NotNull(all[0].RollbackPath);
            Assert.Equal("02_insert.sql", all[1].Name);

            var content = await repository.ReadAsync(all[0], CancellationToken.None);
            Assert.Contains("CREATE TABLE", content, StringComparison.Ordinal);
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    public async Task JsonRepository_GuardaPerfilSinContraseña()
    {
        var folder = Path.Combine(Path.GetTempPath(), $"rewind-settings-{Guid.NewGuid():N}");
        try
        {
            var repository = new JsonProjectRepository(folder);
            var profile = new ConnectionProfile("local", "postgresql", "localhost")
            {
                Database = "db",
                Authentication = AuthenticationMode.UserPassword,
                UserName = "usuario"
            };

            await repository.SaveProfilesAsync([profile], CancellationToken.None);
            var loaded = (await repository.LoadProfilesAsync(CancellationToken.None)).Single();

            Assert.Equal("local", loaded.Name);
            Assert.Equal("usuario", loaded.UserName);
            Assert.Equal("db", loaded.Database);

            var json = await File.ReadAllTextAsync(Path.Combine(folder, "profiles.json"));
            Assert.DoesNotContain("\"Password\"", json, StringComparison.OrdinalIgnoreCase);
            Assert.DoesNotContain("secret", json, StringComparison.OrdinalIgnoreCase);
        }
        finally
        {
            Directory.Delete(folder, recursive: true);
        }
    }
}
