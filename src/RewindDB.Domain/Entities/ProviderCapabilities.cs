namespace RewindDB.Domain.Entities;

/// <summary>
/// Limites reales de cada motor. "Tirar atrás" no es igual en todos:
/// MySQL, MariaDB y Oracle hacen commit implícito al ejecutar DDL.
/// </summary>
public sealed record ProviderCapabilities(
    bool SupportsTransactionalDdl,
    bool SupportsSavepoints,
    string StatementTerminator,
    string Notes);
