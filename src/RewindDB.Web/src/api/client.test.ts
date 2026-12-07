import { afterEach, expect, it, vi } from 'vitest';
import { api } from './client';

const jsonResponse = (body: unknown) =>
  ({ ok: true, status: 200, json: async () => body }) as unknown as Response;

afterEach(() => {
  vi.unstubAllGlobals();
});

it('codifica la ruta al leer el contenido de un script', async () => {
  const fetchMock = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) =>
    jsonResponse({ path: '/tmp/a b.sql', content: 'SELECT 1;' }),
  );
  vi.stubGlobal('fetch', fetchMock);

  const content = await api.scriptContent('/tmp/a b.sql');

  expect(content.content).toBe('SELECT 1;');
  expect(String(fetchMock.mock.calls[0][0])).toBe('/api/scripts/content?path=%2Ftmp%2Fa%20b.sql');
});

it('envía el origen y sus opciones sin secretos al listar cambios', async () => {
  const fetchMock = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) =>
    jsonResponse({ sourceId: 'git-local', sets: [{ id: 'feature', name: 'feature', origin: 'git', changes: [] }] }),
  );
  vi.stubGlobal('fetch', fetchMock);

  const changes = await api.sourceChanges({ sourceId: 'git', options: { baseRef: 'main', path: '/repo' } });

  expect(changes.sets[0].id).toBe('feature');
  expect(String(fetchMock.mock.calls[0][0])).toBe('/api/sources/changes');
  expect(fetchMock.mock.calls[0][1]).toMatchObject({
    method: 'POST',
    body: JSON.stringify({ sourceId: 'git', options: { baseRef: 'main', path: '/repo' } }),
  });
});

it('consulta, prueba y quita conexiones a servicios de origen', async () => {
  const fetchMock = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) =>
    jsonResponse({ service: 'github', detail: 'ok', connections: [] }));
  vi.stubGlobal('fetch', fetchMock);

  await api.sourceConnections();
  await api.testSourceConnection('github', { token: 'secreto' });
  await api.removeSourceConnection('git local');

  expect(fetchMock.mock.calls.map(([input, init]) => [String(input), init?.method])).toEqual([
    ['/api/sources/connections', undefined],
    ['/api/sources/connections/github', 'POST'],
    ['/api/sources/connections/git%20local', 'DELETE'],
  ]);
});

it('explora carpetas con y sin carpeta elegida', async () => {
  const fetchMock = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) =>
    jsonResponse({ folder: null, roots: ['C:\\'], parent: null, directories: [] }));
  vi.stubGlobal('fetch', fetchMock);

  await api.browseScripts();
  await api.browseScripts('C:\\mis scripts');

  expect(String(fetchMock.mock.calls[0][0])).toBe('/api/scripts/browse');
  expect(String(fetchMock.mock.calls[1][0])).toBe('/api/scripts/browse?folder=C%3A%5Cmis%20scripts');
});

it('guarda y elimina perfiles y proyectos codificando el nombre', async () => {
  const fetchMock = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) => jsonResponse([]));
  vi.stubGlobal('fetch', fetchMock);

  await api.saveProfile({
    name: 'local', providerId: 'sqlite', server: 'localhost', database: ':memory:',
    authentication: 'Integrated', userName: null, loginTimeoutSeconds: 5, queryTimeoutSeconds: 600,
  });
  await api.deleteProfile('mi perfil');
  await api.saveProject({
    name: 'demo', connectionProfileName: 'local', database: 'db',
    scriptsFolder: 'C:\\scripts', rollbackFolder: '', logsFolder: '', enabled: true,
  });
  await api.deleteProject('mi proyecto');

  expect(fetchMock.mock.calls.map(([input, init]) => [String(input), init?.method])).toEqual([
    ['/api/profiles', 'POST'],
    ['/api/profiles/mi%20perfil', 'DELETE'],
    ['/api/projects', 'POST'],
    ['/api/projects/mi%20proyecto', 'DELETE'],
  ]);
  expect(String(fetchMock.mock.calls[0][1]?.body)).not.toMatch(/"password"\s*:/i);
});

it('consulta catálogos y renueva el TTL de una prueba', async () => {
  const fetchMock = vi.fn(async (input: string | URL | Request) => {
    const url = String(input);
    if (url === '/api/profiles') return jsonResponse([{ name: 'local', providerId: 'sqlite' }]);
    if (url === '/api/projects') return jsonResponse([{ name: 'demo', enabled: true }]);
    return jsonResponse({ id: 'abc', status: 'active' });
  });
  vi.stubGlobal('fetch', fetchMock);

  expect((await api.profiles())[0].name).toBe('local');
  expect((await api.projects())[0].enabled).toBe(true);
  expect((await api.trialHeartbeat('abc')).status).toBe('active');
  expect(String(fetchMock.mock.calls[2][0])).toBe('/api/trials/abc/heartbeat');
});
