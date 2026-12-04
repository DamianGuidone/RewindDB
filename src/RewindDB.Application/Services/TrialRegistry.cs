using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

namespace RewindDB.Application.Services;

/// <summary>
/// Sesiones de prueba activas. En memoria: al cerrar el proceso, las conexiones
/// se disposan y las transacciones sin confirmar se revierten solas.
/// </summary>
public sealed class TrialRegistry(ITextLocalizer? text = null)
{
    private sealed record Entry(Trial Trial, IDbSession Session, IDbProvider Provider);
    private readonly Dictionary<string, Entry> _entries = new(StringComparer.Ordinal);
    private readonly ITextLocalizer _text = text ?? new PassthroughTextLocalizer();

    public void Add(Trial trial, IDbSession session, IDbProvider provider)
        => _entries[trial.Id] = new Entry(trial, session, provider);

    public (Trial Trial, IDbSession Session, IDbProvider Provider) Get(string id) =>
        _entries.TryGetValue(id, out var entry)
            ? (entry.Trial, entry.Session, entry.Provider)
            : throw new KeyNotFoundException(_text.Get("Trial_NotFound", id));

    public void Remove(string id) => _entries.Remove(id);

    public IEnumerable<(Trial Trial, IDbSession Session)> All() =>
        _entries.Values.Select(e => (e.Trial, e.Session)).ToArray();
}
