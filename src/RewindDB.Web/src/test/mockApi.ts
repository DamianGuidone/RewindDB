import { vi } from 'vitest';

export const jsonResponse = (body: unknown, status = 200) =>
  ({
    ok: status < 400,
    status,
    statusText: status < 400 ? 'OK' : 'Error',
    json: async () => body,
  }) as unknown as Response;

export const problemResponse = (detail: string, status = 503) =>
  ({
    ok: false,
    status,
    statusText: 'Error',
    json: async () => ({ detail }),
  }) as unknown as Response;

const engine = {
  id: 'postgresql',
  displayName: 'PostgreSQL',
  supportsTransactionalDdl: true,
  supportsSavepoints: true,
  statementTerminator: ';',
  notes: 'Motor de prueba',
  keywords: ['select', 'update'],
};

const extraEngines = [
  engine,
  {
    id: 'sqlite', displayName: 'SQLite', supportsTransactionalDdl: true,
    supportsSavepoints: true, statementTerminator: ';', notes: 'En memoria', keywords: ['select'],
  },
  {
    id: 'duckdb', displayName: 'DuckDB', supportsTransactionalDdl: true,
    supportsSavepoints: true, statementTerminator: ';', notes: 'En memoria', keywords: ['select'],
  },
];

const execution = {
  executed: 1,
  errors: 1,
  elapsedSeconds: 0.1,
  success: false,
  messages: ['Aplicado correctamente'],
  scripts: [
    { name: 'a.sql', status: 'Success', elapsedSeconds: 0.01, message: 'OK' },
    { name: 'b.sql', status: 'Error', elapsedSeconds: 0.02, message: 'boom' },
  ],
};

const defaults: Record<string, unknown> = {
  'GET /api/health': { status: 'ok', engines: 1, sources: 1 },
  'POST /api/connections/test': {
    providerId: 'sqlite', displayName: 'SQLite', ddlReversible: true, detail: 'SQLite OK',
  },
  'GET /api/engines': extraEngines,
  'GET /api/sources': [
    { id: 'azure-shelveset', displayName: 'Azure DevOps (TFVC shelvesets)' },
    { id: 'github-branch', displayName: 'GitHub (rama vs base)' },
    { id: 'github-pr', displayName: 'GitHub (Pull Request)' },
    { id: 'azure-git-pr', displayName: 'Azure DevOps (Git Pull Request)' },
    { id: 'gitlab-mr', displayName: 'GitLab (Merge Request)' },
    { id: 'git-local', displayName: 'Git local' },
  ],
  'GET /api/profiles': [{
    name: 'local', providerId: 'postgresql', server: 'localhost', database: 'db',
    authentication: 'UserPassword', userName: 'user', loginTimeoutSeconds: 5, queryTimeoutSeconds: 600,
  }],
  'GET /api/projects': [{
    name: 'proyecto', connectionProfileName: 'local', database: 'db',
    scriptsFolder: 'C:\\scripts', rollbackFolder: 'C:\\scripts\\rollback',
    logsFolder: 'C:\\logs', enabled: true,
  }],
  'POST /api/profiles': [
    {
      name: 'local', providerId: 'postgresql', server: 'localhost', database: 'db',
      authentication: 'UserPassword', userName: 'user', loginTimeoutSeconds: 5, queryTimeoutSeconds: 600,
    },
    {
      name: 'nuevo', providerId: 'postgresql', server: 'localhost', database: 'db',
      authentication: 'UserPassword', userName: 'user', loginTimeoutSeconds: 5, queryTimeoutSeconds: 600,
    },
  ],
  'POST /api/projects': [
    {
      name: 'proyecto', connectionProfileName: 'local', database: 'db',
      scriptsFolder: 'C:\\scripts', rollbackFolder: 'C:\\scripts\\rollback',
      logsFolder: 'C:\\logs', enabled: true,
    },
    {
      name: 'nuevo-proyecto', connectionProfileName: 'local', database: 'db',
      scriptsFolder: 'C:\\scripts', rollbackFolder: 'C:\\scripts\\rollback',
      logsFolder: 'C:\\logs', enabled: true,
    },
  ],
  'GET /api/sources/connections': [
    { service: 'github', displayName: 'GitHub', status: 'none', hasToken: false },
    { service: 'azure', displayName: 'Azure DevOps', status: 'session', hasToken: true },
    { service: 'gitlab', displayName: 'GitLab', status: 'environment', hasToken: true },
    { service: 'git-local', displayName: 'Git local', status: 'local', hasToken: false },
  ],
  'POST /api/sources/connections/github': {
    service: 'github',
    detail: 'Conectado como octocat',
    connections: [
      { service: 'github', displayName: 'GitHub', status: 'session', hasToken: true },
      { service: 'azure', displayName: 'Azure DevOps', status: 'session', hasToken: true },
      { service: 'gitlab', displayName: 'GitLab', status: 'environment', hasToken: true },
      { service: 'git-local', displayName: 'Git local', status: 'local', hasToken: false },
    ],
  },
  'DELETE /api/sources/connections/github': [
    { service: 'github', displayName: 'GitHub', status: 'none', hasToken: false },
    { service: 'azure', displayName: 'Azure DevOps', status: 'session', hasToken: true },
    { service: 'gitlab', displayName: 'GitLab', status: 'environment', hasToken: true },
    { service: 'git-local', displayName: 'Git local', status: 'local', hasToken: false },
  ],
  'POST /api/sources/changes': {
    sourceId: 'github',
    sets: [{
      id: 'cambio-1', name: 'Cambio 1', origin: 'github',
      changes: [{ path: 'a.sql', content: 'select 1;', kind: 'Added', origin: 'github' }],
    }],
  },
  'POST /api/sources/materialize': {
    count: 1,
    scripts: [{ path: 'a.sql', origin: 'github' }],
  },
  'POST /api/plans': {
    count: 1,
    scripts: [{
      order: 1,
      path: 'C:\\scripts\\a.sql',
      selected: true,
      rollbackPath: 'C:\\scripts\\rollback\\a.sql',
      origin: 'github',
    }],
  },
  'GET /api/scripts/content': { path: 'C:\\scripts\\a.sql', content: 'select 1;' },
  'GET /api/scripts/content/rollback': { path: 'C:\\scripts\\rollback\\a.sql', content: 'delete from t;' },
  'POST /api/preview': {
    count: 1, warnings: 1,
    items: [{
      scriptName: 'a.sql', statement: 'select 1', category: 'Read',
      reversible: true, estimatedRows: 1, warnings: ['Revisar'],
    }],
  },
  'POST /api/apply': execution,
  'POST /api/rollback': execution,
  'POST /api/undo': execution,
  'GET /api/ai/status': {
    providers: [
      { id: 'ollama', configured: true, detail: 'llama3.2' },
      { id: 'gemini', configured: false, detail: 'REWINDDB_AI_KEY' },
    ],
  },
  'POST /api/journal/list': {
    entries: [
      { scriptKey: 'C:\\scripts\\a.sql', appliedAt: '2026-12-07 10:00:00' },
      { scriptKey: 'C:\\scripts\\b.sql', appliedAt: '2026-12-07 10:01:00' },
    ],
  },
  'POST /api/rollback-suggest': {
    sql: 'delete from t;', providerId: 'postgresql', model: 'prueba',
    isVerified: true, cannotReverse: false, notes: ['Revisar antes de usar'],
  },
  'POST /api/object-definition': {
    supported: true, exists: true,
    objectType: 'PROCEDURE', objectName: 'dbo.usp_Vender',
    definitionSql: 'CREATE PROCEDURE dbo.usp_Vender AS SELECT 1;',
    suggestedRollbackSql: 'CREATE OR ALTER PROCEDURE dbo.usp_Vender AS SELECT 0;',
    detail: 'La definición vigente está en la BD.',
  },
  'POST /api/trials': {
    id: 'trial-1', providerId: 'postgresql', ddlRollbackSafe: true, warnings: [],
    expiresAtUtc: new Date(Date.now() + 5 * 60_000).toISOString(),
  },
  'POST /api/explain': {
    supported: true, format: 'json',
    planText: JSON.stringify([{
      Plan: {
        'Plan Node Type': 'Seq Scan', 'Relation Name': 'ventas', 'Plan Rows': 1,
        Plans: [{ 'Plan Node Type': 'Result', 'Plan Rows': 1 }],
      },
    }]),
    detail: 'Plan calculado sin ejecutar la sentencia.',
  },
  'POST /api/trials/execute': {
    statements: [{
      statement: 'select 1', elapsedSeconds: 0.01, error: null,
      columns: ['id', 'nombre'], rows: [[1, 'uno'], [2, null]],
    }],
    warnings: [],
  },
  'POST /api/trials/commit': { id: 'trial-1', status: 'committed' },
  'POST /api/trials/rollback': { id: 'trial-1', status: 'rolled back' },
  'POST /api/trials/heartbeat': { id: 'trial-1', status: 'active' },
  'GET /api/scripts/browse': {
    folder: null, roots: ['C:\\'], parent: null,
    directories: [{ path: 'C:\\scripts', name: 'scripts' }],
    files: [],
  },
  'GET /api/scripts/list': {
    folder: 'C:\\scripts',
    roots: ['C:\\scripts', 'C:\\temp'],
    scripts: [{
      path: 'C:\\scripts\\a.sql', name: 'a.sql',
      rollbackPath: 'C:\\scripts\\a_VOLVER.sql', selected: true, order: 1,
    }],
  },
  'PUT /api/scripts/content': { path: 'C:\\scripts\\a.sql', content: 'select 2;' },
  'PUT /api/scripts/rollback': { path: 'C:\\scripts\\a_VOLVER.sql', content: 'delete from t;' },
};

function isResponse(value: unknown): value is Response {
  return typeof value === 'object' && value !== null && 'ok' in value && 'status' in value;
}

/** Simula la API completa; `overrides` permite forzar errores por ruta. */
export function stubApi(overrides: Record<string, unknown> = {}) {
  const replies = { ...defaults, ...overrides };

  const handler = async (input: string | URL | Request, init?: RequestInit) => {
    const parsed = new URL(String(input), 'http://localhost');
    const path = parsed.pathname;
    const method = init?.method ?? 'GET';

    if (path === '/api/scripts/browse') {
      const base = replies['GET /api/scripts/browse'];
      if (isResponse(base)) return base;
      const folder = parsed.searchParams.get('folder');
      if (folder) {
        const roots = (base as { roots?: string[] } | undefined)?.roots ?? ['C:\\'];
        return jsonResponse({
          folder, roots, parent: 'C:\\',
          directories: [{ path: `${folder}\\sub`, name: 'sub' }],
          files: [{ path: `${folder}\\01_demo.sql`, name: '01_demo.sql' }],
        });
      }
      return jsonResponse(base);
    }

    if (path === '/api/scripts/list') {
      const value = replies['GET /api/scripts/list'];
      return isResponse(value) ? value : jsonResponse(value);
    }

    if (path === '/api/scripts/content') {
      const key = method === 'PUT'
        ? 'PUT /api/scripts/content'
        : (parsed.searchParams.get('path') ?? '').includes('rollback')
          ? 'GET /api/scripts/content/rollback'
          : 'GET /api/scripts/content';
      const value = replies[key];
      return isResponse(value) ? value : jsonResponse(value);
    }

    if (path === '/api/scripts/rollback') {
      const value = replies['PUT /api/scripts/rollback'];
      return isResponse(value) ? value : jsonResponse(value);
    }

    if ((path.startsWith('/api/profiles/') || path.startsWith('/api/projects/')) && method === 'DELETE') {
      const value = replies[`DELETE ${path}`];
      return isResponse(value) ? value : jsonResponse(value ?? []);
    }

    if (path.startsWith('/api/trials/')) {
      const action = path.split('/').pop() ?? '';
      const key = `POST /api/trials/${action}`;
      const value = replies[key];
      if (value === undefined) throw new Error(`Ruta sin mock: ${key}`);
      return isResponse(value) ? value : jsonResponse(value);
    }

    // El cliente añade ?culture=; la ruta del mock es independiente de la cultura.
    const key = `${method} ${path}`;
    const value = replies[key];
    if (value === undefined) throw new Error(`URL inesperada: ${key}`);
    return isResponse(value) ? value : jsonResponse(value);
  };

  vi.stubGlobal('fetch', vi.fn(handler));
}
