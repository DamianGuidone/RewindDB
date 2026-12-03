using RewindDB.Domain.Entities;

namespace RewindDB.Domain.Ports;

public interface IRollbackGenerator
{
    string Id { get; }
    Task<RollbackSuggestion> SuggestAsync(string sql, CancellationToken cancellationToken);
}

public interface IRollbackGeneratorResolver
{
    IReadOnlyList<IRollbackGenerator> All { get; }
    IRollbackGenerator Get(string id);
}
