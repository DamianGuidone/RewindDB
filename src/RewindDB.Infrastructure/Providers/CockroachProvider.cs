using RewindDB.Domain.Entities;

namespace RewindDB.Infrastructure.Providers;

/// <summary>
/// CockroachDB habla el protocolo de PostgreSQL: reutiliza Npgsql y su journal.
/// </summary>
public sealed class CockroachProvider : PostgresProvider
{
    public override string Id => "cockroachdb";
    public override string DisplayName => "CockroachDB";

    public override ProviderCapabilities Capabilities => new(
        SupportsTransactionalDdl: true,
        SupportsSavepoints: true,
        StatementTerminator: ";",
        Notes: "Protocolo PostgreSQL. Cambios de esquema con limitaciones propias del motor.");

    public override IReadOnlyList<string> Keywords =>
    [
        .. base.Keywords,
        "REGIONAL", "BY ROW", "TTL"
    ];
}
