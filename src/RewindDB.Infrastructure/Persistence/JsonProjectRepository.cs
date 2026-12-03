using System.Text.Json;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Infrastructure.Persistence;

/// <summary>
/// Persistencia local de proyectos, perfiles y opciones en archivos del usuario.
/// Nunca guarda contraseñas: los secretos se resuelven al ejecutar.
/// </summary>
public sealed class JsonProjectRepository : IProjectRepository
{
    private static readonly JsonSerializerOptions SerializerOptions = new()
    {
        WriteIndented = true,
        PropertyNameCaseInsensitive = true
    };

    private readonly string _folder;

    public JsonProjectRepository(string folder)
    {
        _folder = folder;
        Directory.CreateDirectory(_folder);
    }

    public async Task<IReadOnlyList<DeploymentProject>> LoadProjectsAsync(CancellationToken cancellationToken)
    {
        var dtos = await ReadAsync<List<ProjectDto>>("projects.json", cancellationToken) ?? [];
        return dtos.Select(d => d.ToEntity()).ToArray();
    }

    public Task SaveProjectsAsync(IEnumerable<DeploymentProject> projects, CancellationToken cancellationToken) =>
        WriteAsync("projects.json", projects.Select(ProjectDto.FromEntity).ToArray(), cancellationToken);

    public async Task<IReadOnlyList<ConnectionProfile>> LoadProfilesAsync(CancellationToken cancellationToken)
    {
        var dtos = await ReadAsync<List<ProfileDto>>("profiles.json", cancellationToken) ?? [];
        return dtos.Select(d => d.ToEntity()).ToArray();
    }

    public Task SaveProfilesAsync(IEnumerable<ConnectionProfile> profiles, CancellationToken cancellationToken) =>
        WriteAsync("profiles.json", profiles.Select(ProfileDto.FromEntity).ToArray(), cancellationToken);

    public async Task<ExecutionOptions> LoadOptionsAsync(CancellationToken cancellationToken)
    {
        var dto = await ReadAsync<OptionsDto>("options.json", cancellationToken);
        return dto is null
            ? new ExecutionOptions()
            : new ExecutionOptions(dto.CommitPerScript, dto.StopOnFirstError, dto.RollbackSuccessfulOnFailure, false);
    }

    public Task SaveOptionsAsync(ExecutionOptions options, CancellationToken cancellationToken) =>
        WriteAsync("options.json", OptionsDto.FromEntity(options), cancellationToken);

    private async Task<T?> ReadAsync<T>(string fileName, CancellationToken cancellationToken)
    {
        var path = Path.Combine(_folder, fileName);
        if (!File.Exists(path))
            return default;

        await using var stream = File.OpenRead(path);
        return await JsonSerializer.DeserializeAsync<T>(stream, SerializerOptions, cancellationToken);
    }

    private async Task WriteAsync<T>(string fileName, T value, CancellationToken cancellationToken)
    {
        var path = Path.Combine(_folder, fileName);
        await using var stream = File.Create(path);
        await JsonSerializer.SerializeAsync(stream, value, SerializerOptions, cancellationToken);
    }

    private sealed class ProjectDto
    {
        public string Name { get; set; } = string.Empty;
        public string ConnectionProfileName { get; set; } = string.Empty;
        public string Database { get; set; } = string.Empty;
        public string ScriptsFolder { get; set; } = string.Empty;
        public string RollbackFolder { get; set; } = string.Empty;
        public string LogsFolder { get; set; } = string.Empty;
        public bool Enabled { get; set; } = true;
        public Dictionary<string, string> RollbackLinks { get; set; } = new();

        public static ProjectDto FromEntity(DeploymentProject entity) => new()
        {
            Name = entity.Name,
            ConnectionProfileName = entity.ConnectionProfileName,
            Database = entity.Database,
            ScriptsFolder = entity.ScriptsFolder,
            RollbackFolder = entity.RollbackFolder,
            LogsFolder = entity.LogsFolder,
            Enabled = entity.Enabled,
            RollbackLinks = entity.RollbackLinks
        };

        public DeploymentProject ToEntity()
        {
            var entity = new DeploymentProject(Name)
            {
                ConnectionProfileName = ConnectionProfileName,
                Database = Database,
                ScriptsFolder = ScriptsFolder,
                RollbackFolder = RollbackFolder,
                LogsFolder = LogsFolder,
                Enabled = Enabled
            };
            foreach (var (key, value) in RollbackLinks)
                entity.LinkRollback(key, value);
            return entity;
        }
    }

    private sealed class ProfileDto
    {
        public string Name { get; set; } = string.Empty;
        public string ProviderId { get; set; } = string.Empty;
        public string Server { get; set; } = string.Empty;
        public string Database { get; set; } = string.Empty;
        public string Authentication { get; set; } = "Integrated";
        public string? UserName { get; set; }
        public int LoginTimeoutSeconds { get; set; } = 5;
        public int QueryTimeoutSeconds { get; set; } = 600;
        public bool Encrypt { get; set; } = true;
        public bool TrustServerCertificate { get; set; } = true;

        public static ProfileDto FromEntity(ConnectionProfile entity) => new()
        {
            Name = entity.Name,
            ProviderId = entity.ProviderId,
            Server = entity.Server,
            Database = entity.Database,
            Authentication = entity.Authentication.ToString(),
            UserName = entity.UserName,
            LoginTimeoutSeconds = entity.LoginTimeoutSeconds,
            QueryTimeoutSeconds = entity.QueryTimeoutSeconds,
            Encrypt = entity.Encrypt,
            TrustServerCertificate = entity.TrustServerCertificate
        };

        public ConnectionProfile ToEntity() => new(Name, ProviderId, Server)
        {
            Database = Database,
            Authentication = Enum.TryParse<AuthenticationMode>(Authentication, out var mode)
                ? mode
                : AuthenticationMode.Integrated,
            UserName = UserName,
            LoginTimeoutSeconds = LoginTimeoutSeconds,
            QueryTimeoutSeconds = QueryTimeoutSeconds,
            Encrypt = Encrypt,
            TrustServerCertificate = TrustServerCertificate
        };
    }

    private sealed class OptionsDto
    {
        public bool CommitPerScript { get; set; } = true;
        public bool StopOnFirstError { get; set; }
        public bool RollbackSuccessfulOnFailure { get; set; } = true;

        public static OptionsDto FromEntity(ExecutionOptions entity) => new()
        {
            CommitPerScript = entity.CommitPerScript,
            StopOnFirstError = entity.StopOnFirstError,
            RollbackSuccessfulOnFailure = entity.RollbackSuccessfulOnFailure
        };
    }
}
