namespace RewindDB.Api;

public sealed record EngineDto(
    string Id,
    string DisplayName,
    bool SupportsTransactionalDdl,
    bool SupportsSavepoints,
    string StatementTerminator,
    string Notes);

public sealed record SourceDto(string Id, string DisplayName);

public sealed record HealthDto(string Status, int Engines, int Sources);

public sealed record TrialStatusDto(string Id, string Status);

public sealed record PlanRequest(
    string ScriptsFolder,
    string? RollbackFolder,
    bool DryRun = true);

public sealed record PlanDto(
    int Count,
    IReadOnlyList<ScriptDto> Scripts);

public sealed record ScriptDto(
    int Order,
    string Path,
    bool Selected,
    string? RollbackPath,
    string? Origin);

public sealed record ConnectionDto(
    string ProviderId,
    string Server,
    string Database,
    string? UserName = null,
    int LoginTimeoutSeconds = 5,
    int QueryTimeoutSeconds = 600);

public sealed record ExecutionOptionsDto(
    bool CommitPerScript = true,
    bool StopOnFirstError = false,
    bool RollbackSuccessfulOnFailure = true,
    bool DryRun = false);

public sealed record ApplyRequest(
    ConnectionDto Connection,
    string ScriptsFolder,
    string? RollbackFolder,
    ExecutionOptionsDto? Options);

public sealed record RollbackRequest(
    ConnectionDto Connection,
    string ScriptsFolder,
    string? RollbackFolder);

public sealed record ExecutionResultDto(
    int Executed,
    int Errors,
    double ElapsedSeconds,
    bool Success,
    IReadOnlyList<string> Messages);

public sealed record TrialStartRequest(ConnectionDto Connection);

public sealed record TrialDto(
    string Id,
    string ProviderId,
    bool DdlRollbackSafe,
    IReadOnlyList<string> Warnings);

public sealed record TrialExecuteRequest(string Script);

public sealed record TrialStatementDto(
    string Statement,
    double ElapsedSeconds,
    string? Error,
    IReadOnlyList<object?[]>? Rows);

public sealed record TrialResultDto(
    IReadOnlyList<TrialStatementDto> Statements,
    IReadOnlyList<string> Warnings);

public sealed record PreviewRequest(
    ConnectionDto Connection,
    string ScriptsFolder,
    string? RollbackFolder);

public sealed record ImpactItemDto(
    string ScriptName,
    string Statement,
    string Category,
    bool Reversible,
    long? EstimatedRows,
    IReadOnlyList<string> Warnings);

public sealed record ImpactReportDto(
    int Count,
    int Warnings,
    IReadOnlyList<ImpactItemDto> Items);

public sealed record UndoRequest(
    ConnectionDto Connection,
    string ScriptsFolder,
    string? RollbackFolder,
    string JournalKey);

public sealed record SuggestRequest(string ScriptPath, string ProviderId);

public sealed record SuggestDto(
    string Sql,
    string ProviderId,
    string Model,
    bool IsVerified,
    bool CannotReverse,
    IReadOnlyList<string> Notes);
