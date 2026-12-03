namespace RewindDB.Domain.Entities;

public enum AuthenticationMode
{
    Integrated,
    UserPassword
}

/// <summary>
/// Perfil de conexión. Nunca contiene contraseñas: el secreto se resuelve al ejecutar
/// desde variables de entorno o del almacén de secretos del usuario.
/// </summary>
public sealed class ConnectionProfile
{
    public ConnectionProfile(string name, string providerId, string server)
    {
        Name = name;
        ProviderId = providerId;
        Server = server;
    }

    public string Name { get; }
    public string ProviderId { get; }
    public string Server { get; set; }
    public string Database { get; set; } = string.Empty;
    public AuthenticationMode Authentication { get; set; } = AuthenticationMode.Integrated;
    public string? UserName { get; set; }
    public int LoginTimeoutSeconds { get; set; } = 5;
    public int QueryTimeoutSeconds { get; set; } = 600;
    public bool Encrypt { get; set; } = true;
    public bool TrustServerCertificate { get; set; } = true;
}
