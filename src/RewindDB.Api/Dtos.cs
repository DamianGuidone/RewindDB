namespace RewindDB.Api;

public sealed record EngineDto(
    string Id,
    string DisplayName,
    bool SupportsTransactionalDdl,
    bool SupportsSavepoints,
    string StatementTerminator,
    string Notes,
    IReadOnlyList<string> Keywords);

public sealed record SourceDto(string Id, string DisplayName);

public sealed record HealthDto(string Status, int Engines, int Sources);

public sealed record TrialStatusDto(string Id, string Status);

public sealed record PlanRequest(
    string ScriptsFolder,
    string? RollbackFolder,
    bool DryRun = true,
    IReadOnlyList<string>? SelectedPaths = null);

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

public sealed record ConnectionTestResultDto(
    string ProviderId,
    string DisplayName,
    bool DdlReversible,
    string Detail);

public sealed record JournalEntryDto(string ScriptKey, string AppliedAt);

public sealed record JournalListDto(IReadOnlyList<JournalEntryDto> Entries);

public sealed record ExecutionOptionsDto(
    bool CommitPerScript = true,
    bool StopOnFirstError = false,
    bool RollbackSuccessfulOnFailure = true,
    bool DryRun = false);

public sealed record ApplyRequest(
    ConnectionDto Connection,
    string ScriptsFolder,
    string? RollbackFolder,
    ExecutionOptionsDto? Options,
    IReadOnlyList<string>? SelectedPaths = null);

public sealed record RollbackRequest(
    ConnectionDto Connection,
    string ScriptsFolder,
    string? RollbackFolder,
    IReadOnlyList<string>? SelectedPaths = null);

public sealed record ScriptResultDto(
    string Name,
    string Status,
    double ElapsedSeconds,
    string? Message);

public sealed record ExecutionResultDto(
    int Executed,
    int Errors,
    double ElapsedSeconds,
    bool Success,
    IReadOnlyList<string> Messages,
    IReadOnlyList<ScriptResultDto> Scripts);

public sealed record TrialStartRequest(ConnectionDto Connection);

public sealed record TrialDto(
    string Id,
    string ProviderId,
    bool DdlRollbackSafe,
    IReadOnlyList<string> Warnings,
    DateTimeOffset ExpiresAtUtc);

public sealed record TrialExecuteRequest(string Script);

public sealed record TrialStatementDto(
    string Statement,
    double ElapsedSeconds,
    string? Error,
    IReadOnlyList<object?[]>? Rows,
    IReadOnlyList<string>? Columns = null);

public sealed record TrialResultDto(
    IReadOnlyList<TrialStatementDto> Statements,
    IReadOnlyList<string> Warnings);

public sealed record PreviewRequest(
    ConnectionDto Connection,
    string ScriptsFolder,
    string? RollbackFolder,
    IReadOnlyList<string>? SelectedPaths = null);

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

public sealed record AiProviderStatusDto(string Id, bool Configured, string Detail);

public sealed record AiStatusDto(IReadOnlyList<AiProviderStatusDto> Providers);

public sealed record SuggestDto(
    string Sql,
    string ProviderId,
    string Model,
    bool IsVerified,
    bool CannotReverse,
    IReadOnlyList<string> Notes);

// UC-30: comparacion contra la BD y rollback autogenerado (solo lectura).
public sealed record ObjectDefinitionRequest(ConnectionDto Connection, string Script);

public sealed record ObjectDefinitionDto(
    bool Supported,
    bool Exists,
    string? ObjectType,
    string? ObjectName,
    string? DefinitionSql,
    string? SuggestedRollbackSql,
    string Detail);

// UC-31: plan de ejecucion sin ejecutar la sentencia.
public sealed record ExplainRequest(ConnectionDto Connection, string Statement);

public sealed record ExplainDto(
    bool Supported,
    string? Format,
    string? PlanText,
    string Detail);

// UC-03, Fase 3: contratos HTTP de los endpoints lectores. Ningún DTO contiene
// tokens ni contraseñas; los secretos siguen siendo variables de entorno.

public sealed record ScriptContentDto(string Path, string Content);

public sealed record SourceOptionsDto(
    string? Owner = null,
    string? Repository = null,
    string? BaseRef = null,
    string? Project = null,
    string? Host = null,
    string? Path = null,
    string? Organization = null);

public sealed record SourceChangesRequest(string SourceId, SourceOptionsDto? Options = null);

public sealed record SourceChangeDto(string Path, string Content, string Kind, string Origin);

public sealed record SourceChangeSetDto(
    string Id,
    string Name,
    string Origin,
    IReadOnlyList<SourceChangeDto> Changes);

public sealed record SourceChangesDto(string SourceId, IReadOnlyList<SourceChangeSetDto> Sets);

public sealed record MaterializeSourceRequest(
    string SourceId,
    string ChangeId,
    string OutputFolder,
    SourceOptionsDto? Options = null);

public sealed record MaterializedScriptDto(string Path, string Origin);

public sealed record MaterializedScriptsDto(int Count, IReadOnlyList<MaterializedScriptDto> Scripts);

// UC-11: estado y prueba de conexiones a servicios de origen (sin secretos).
public sealed record SourceConnectionDto(string Service, string DisplayName, string Status, bool HasToken);

public sealed record SourceConnectionRequestDto(
    string? Token = null,
    string? Host = null,
    string? Organization = null,
    string? Path = null);

public sealed record SourceConnectionResultDto(
    string Service,
    string Detail,
    IReadOnlyList<SourceConnectionDto> Connections);

public sealed record ProfileDto(
    string Name,
    string ProviderId,
    string Server,
    string Database,
    string Authentication,
    string? UserName,
    int LoginTimeoutSeconds,
    int QueryTimeoutSeconds);

public sealed record ProjectDto(
    string Name,
    string ConnectionProfileName,
    string Database,
    string ScriptsFolder,
    string RollbackFolder,
    string LogsFolder,
    bool Enabled);

// UC-04: origen local y control de la selección/ escritura de scripts.
public sealed record ScriptListItemDto(
    string Path,
    string Name,
    string? RollbackPath,
    bool Selected,
    int Order);

public sealed record ScriptListDto(
    string Folder,
    IReadOnlyList<string> Roots,
    IReadOnlyList<ScriptListItemDto> Scripts);

// UC-10: navegación del árbol de carpetas dentro de las raíces permitidas.
public sealed record ScriptDirectoryDto(string Path, string Name);

public sealed record ScriptBrowseDto(
    string? Folder,
    IReadOnlyList<string> Roots,
    string? Parent,
    IReadOnlyList<ScriptDirectoryDto> Directories,
    IReadOnlyList<ScriptDirectoryDto> Files);

public sealed record ScriptContentWriteDto(string Path, string Content);
