using ApplyDB.Domain.Entities;

namespace ApplyDB.Domain.Ports;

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
