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

export type ConnectionInput = Optional<
  components['schemas']['ConnectionDto'],
  'loginTimeoutSeconds' | 'queryTimeoutSeconds'
>;

export type Health = ResponseOf<operations['Health']>;
export type Engine = components['schemas']['EngineDto'];
export type Source = components['schemas']['SourceDto'];
export type Plan = components['schemas']['PlanDto'];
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
export type ImpactReport = components['schemas']['ImpactReportDto'];
export type Suggestion = components['schemas']['SuggestDto'];
export type Trial = components['schemas']['TrialDto'];
export type TrialResult = components['schemas']['TrialResultDto'];
export type TrialStatus = components['schemas']['TrialStatusDto'];

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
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

function post<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, { method: 'POST', body: JSON.stringify(body) });
}

export const api = {
  health: () => request<Health>('/api/health'),
  engines: () => request<Engine[]>('/api/engines'),
  sources: () => request<Source[]>('/api/sources'),
  plans: (body: PlanInput) => post<Plan>('/api/plans', body),
  apply: (body: ApplyInput) => post<ExecutionResult>('/api/apply', body),
  rollback: (body: RollbackInput) => post<ExecutionResult>('/api/rollback', body),
  preview: (body: PreviewInput) => post<ImpactReport>('/api/preview', body),
  undo: (body: UndoInput) => post<ExecutionResult>('/api/undo', body),
  suggest: (body: SuggestInput) => post<Suggestion>('/api/rollback-suggest', body),
  beginTrial: (connection: ConnectionInput) => post<Trial>('/api/trials', { connection }),
  executeInTrial: (id: string, script: string) =>
    post<TrialResult>(`/api/trials/${encodeURIComponent(id)}/execute`, { script }),
  commitTrial: (id: string) =>
    post<TrialStatus>(`/api/trials/${encodeURIComponent(id)}/commit`, {}),
  rollbackTrial: (id: string) =>
    post<TrialStatus>(`/api/trials/${encodeURIComponent(id)}/rollback`, {}),
};
