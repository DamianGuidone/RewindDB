import type { ConnectionValue } from '@rewinddb/db-connection-panel';
import type { components, operations } from './schema';

/** Tipos derivados del OpenAPI 3.1 generado desde la API (ver openapi/v1.json). */
type ResponseOf<TOperation> = TOperation extends {
  responses: { 200: { content: { 'application/json': infer TBody } } };
}
  ? TBody
  : never;

type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;
type WithConnection<T extends { connection: components['schemas']['ConnectionDto'] }> =
  Omit<T, 'connection'> & { connection: ConnectionInput };

export type ConnectionTestResult = components['schemas']['ConnectionTestResultDto'];
export type ConnectionInput = Optional<
  components['schemas']['ConnectionDto'],
  'loginTimeoutSeconds' | 'queryTimeoutSeconds'
>;

export type Health = ResponseOf<operations['Health']>;
export type Engine = components['schemas']['EngineDto'];
export type Source = components['schemas']['SourceDto'];
export type Plan = components['schemas']['PlanDto'];
export type Script = components['schemas']['ScriptDto'];
export type ExecutionOptions = components['schemas']['ExecutionOptionsDto'];
export type PlanInput = Optional<components['schemas']['PlanRequest'], 'rollbackFolder' | 'dryRun'>;
export type ApplyInput = Optional<
  WithConnection<components['schemas']['ApplyRequest']>,
  'rollbackFolder' | 'options'
>;
export type RollbackInput = Optional<
  WithConnection<components['schemas']['RollbackRequest']>,
  'rollbackFolder'
>;
export type PreviewInput = Optional<
  WithConnection<components['schemas']['PreviewRequest']>,
  'rollbackFolder'
>;
export type UndoInput = Optional<
  WithConnection<components['schemas']['UndoRequest']>,
  'rollbackFolder'
>;
export type SuggestInput = components['schemas']['SuggestRequest'];
export type ExecutionResult = components['schemas']['ExecutionResultDto'];
export type ScriptResult = components['schemas']['ScriptResultDto'];
export type AiProviderStatus = components['schemas']['AiProviderStatusDto'];
export type AiStatus = components['schemas']['AiStatusDto'];
export type JournalEntryItem = components['schemas']['JournalEntryDto'];
export type JournalList = components['schemas']['JournalListDto'];
export type ImpactReport = components['schemas']['ImpactReportDto'];
export type Suggestion = components['schemas']['SuggestDto'];
export type ObjectDefinition = components['schemas']['ObjectDefinitionDto'];
export type ObjectDefinitionInput = WithConnection<components['schemas']['ObjectDefinitionRequest']>;
export type ExplainPlan = components['schemas']['ExplainDto'];
export type ExplainInput = WithConnection<components['schemas']['ExplainRequest']>;
export type Trial = components['schemas']['TrialDto'];
export type TrialResult = components['schemas']['TrialResultDto'];
export type TrialStatus = components['schemas']['TrialStatusDto'];

// UC-03, Fase 3: contratos lectores y ciclo de vida de trials.
export type ScriptContent = components['schemas']['ScriptContentDto'];
export type SourceOptions = components['schemas']['SourceOptionsDto'];
export type SourceChangesRequest = components['schemas']['SourceChangesRequest'];
export type SourceChanges = components['schemas']['SourceChangesDto'];
export type SourceChangeSet = components['schemas']['SourceChangeSetDto'];
export type MaterializeSourceRequest = components['schemas']['MaterializeSourceRequest'];
export type MaterializedScripts = components['schemas']['MaterializedScriptsDto'];
export type ScriptListItem = components['schemas']['ScriptListItemDto'];
export type ScriptDirectory = components['schemas']['ScriptDirectoryDto'];
export type SourceConnection = components['schemas']['SourceConnectionDto'];
export type SourceConnectionRequest = components['schemas']['SourceConnectionRequestDto'];
export type SourceConnectionResult = components['schemas']['SourceConnectionResultDto'];
export type ScriptBrowse = components['schemas']['ScriptBrowseDto'];
export type ScriptList = components['schemas']['ScriptListDto'];
export type ScriptContentWrite = components['schemas']['ScriptContentWriteDto'];
export type Profile = components['schemas']['ProfileDto'];
export type Project = components['schemas']['ProjectDto'];

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let apiCulture: 'es-AR' | 'en' | null = null;

/** La SPA envía la misma cultura al servidor para que los mensajes coincidan. */
export function setApiCulture(culture: 'es' | 'en'): void {
  apiCulture = culture === 'en' ? 'en' : 'es-AR';
}

function withCulture(path: string): string {
  return apiCulture ? `${path}${path.includes('?') ? '&' : '?'}culture=${apiCulture}` : path;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(withCulture(path), {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

  if (!response.ok) {
    let message = `${response.status} ${response.statusText}`;
    try {
      const body = (await response.json()) as { detail?: string; title?: string };
      message = body.detail ?? body.title ?? message;
    } catch {
      // ProblemDetails sin cuerpo JSON: se conserva el estado HTTP.
    }
    throw new ApiError(response.status, message);
  }

  return (await response.json()) as T;
}

function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    body: JSON.stringify(body),
    ...(signal ? { signal } : {}),
  });
}

export const api = {
  health: () => request<Health>('/api/health'),
  testConnection: (body: ConnectionInput) =>
    post<ConnectionTestResult>('/api/connections/test', body),
  engines: () => request<Engine[]>('/api/engines'),
  sources: () => request<Source[]>('/api/sources'),
  plans: (body: PlanInput) => post<Plan>('/api/plans', body),
  apply: (body: ApplyInput, signal?: AbortSignal) => post<ExecutionResult>('/api/apply', body, signal),
  rollback: (body: RollbackInput, signal?: AbortSignal) =>
    post<ExecutionResult>('/api/rollback', body, signal),
  preview: (body: PreviewInput) => post<ImpactReport>('/api/preview', body),
  undo: (body: UndoInput, signal?: AbortSignal) => post<ExecutionResult>('/api/undo', body, signal),
  suggest: (body: SuggestInput) => post<Suggestion>('/api/rollback-suggest', body),
  objectDefinition: (body: ObjectDefinitionInput) =>
    post<ObjectDefinition>('/api/object-definition', body),
  explain: (body: ExplainInput) => post<ExplainPlan>('/api/explain', body),
  aiStatus: () => request<AiStatus>('/api/ai/status'),
  journalList: (body: ConnectionInput) => post<JournalList>('/api/journal/list', body),
  beginTrial: (connection: ConnectionInput) => post<Trial>('/api/trials', { connection }),
  executeInTrial: (id: string, script: string) =>
    post<TrialResult>(`/api/trials/${encodeURIComponent(id)}/execute`, { script }),
  commitTrial: (id: string) =>
    post<TrialStatus>(`/api/trials/${encodeURIComponent(id)}/commit`, {}),
  rollbackTrial: (id: string) =>
    post<TrialStatus>(`/api/trials/${encodeURIComponent(id)}/rollback`, {}),
  trialHeartbeat: (id: string) =>
    post<TrialStatus>(`/api/trials/${encodeURIComponent(id)}/heartbeat`, {}),
  scriptContent: (path: string) =>
    request<ScriptContent>(`/api/scripts/content?path=${encodeURIComponent(path)}`),
  sourceChanges: (body: SourceChangesRequest) =>
    post<SourceChanges>('/api/sources/changes', body),
  materializeSource: (body: MaterializeSourceRequest) =>
    post<MaterializedScripts>('/api/sources/materialize', body),
  sourceConnections: () => request<SourceConnection[]>('/api/sources/connections'),
  testSourceConnection: (service: string, body: SourceConnectionRequest) =>
    post<SourceConnectionResult>(`/api/sources/connections/${encodeURIComponent(service)}`, body),
  removeSourceConnection: (service: string) =>
    request<SourceConnection[]>(`/api/sources/connections/${encodeURIComponent(service)}`, { method: 'DELETE' }),
  profiles: () => request<Profile[]>('/api/profiles'),
  saveProfile: (body: Profile) => post<Profile[]>('/api/profiles', body),
  deleteProfile: (name: string) =>
    request<Profile[]>(`/api/profiles/${encodeURIComponent(name)}`, { method: 'DELETE' }),
  projects: () => request<Project[]>('/api/projects'),
  saveProject: (body: Project) => post<Project[]>('/api/projects', body),
  deleteProject: (name: string) =>
    request<Project[]>(`/api/projects/${encodeURIComponent(name)}`, { method: 'DELETE' }),
  scriptList: (folder: string) =>
    request<ScriptList>(`/api/scripts/list?folder=${encodeURIComponent(folder)}`),
  browseScripts: (folder?: string) =>
    request<ScriptBrowse>(
      folder ? `/api/scripts/browse?folder=${encodeURIComponent(folder)}` : '/api/scripts/browse',
    ),
  saveScriptContent: (body: ScriptContentWrite) =>
    request<ScriptContent>('/api/scripts/content', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  saveRollback: (body: ScriptContentWrite) =>
    request<ScriptContent>('/api/scripts/rollback', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
};

/** Convierte el valor del panel reutilizable al DTO de la API (sin password). */
export function connectionFromValue(value: ConnectionValue): ConnectionInput {
  return {
    providerId: value.providerId,
    server: value.server,
    database: value.database,
    userName: value.userName || null,
    loginTimeoutSeconds: Number(value.loginTimeoutSeconds ?? 5),
    queryTimeoutSeconds: Number(value.queryTimeoutSeconds ?? 600),
  };
}

export function connectionFromProfile(profile: Profile): ConnectionValue {
  return {
    providerId: profile.providerId,
    server: profile.server,
    database: profile.database,
    userName: profile.userName ?? '',
    loginTimeoutSeconds: Number(profile.loginTimeoutSeconds),
    queryTimeoutSeconds: Number(profile.queryTimeoutSeconds),
  };
}

export function isApiErrorStatus(cause: unknown, status: number): boolean {
  return cause instanceof ApiError && cause.status === status;
}
