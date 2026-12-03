using RewindDB.Domain.Entities;

namespace RewindDB.Domain.Ports;

/// <summary>
/// Persistencia de proyectos, perfiles y opciones en archivos del usuario.
/// Nunca guarda contraseñas.
/// </summary>
public interface IProjectRepository
{
    Task<IReadOnlyList<DeploymentProject>> LoadProjectsAsync(CancellationToken cancellationToken);
    Task SaveProjectsAsync(IEnumerable<DeploymentProject> projects, CancellationToken cancellationToken);
    Task<IReadOnlyList<ConnectionProfile>> LoadProfilesAsync(CancellationToken cancellationToken);
    Task SaveProfilesAsync(IEnumerable<ConnectionProfile> profiles, CancellationToken cancellationToken);
    Task<ExecutionOptions> LoadOptionsAsync(CancellationToken cancellationToken);
    Task SaveOptionsAsync(ExecutionOptions options, CancellationToken cancellationToken);
}
