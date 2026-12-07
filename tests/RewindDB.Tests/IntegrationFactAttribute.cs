namespace RewindDB.Tests;

/// <summary>
/// Fact de integración (UC-15): se omite cuando falta alguna variable de entorno
/// requerida. xUnit 2.9 no tiene Assert.Skip; el Skip del atributo se evalúa al descubrir.
/// </summary>
public sealed class IntegrationFactAttribute : FactAttribute
{
    public IntegrationFactAttribute(params string[] requiredEnv)
    {
        var missing = requiredEnv
            .Where(name => string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable(name)))
            .ToArray();
        if (missing.Length > 0)
            Skip = $"Requiere {string.Join(", ", missing)} (ver MANUAL_USUARIO §8).";
    }
}
