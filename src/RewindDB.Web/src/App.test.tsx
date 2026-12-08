import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import App from './App';
import { I18nProvider } from './i18n/I18nProvider';
import { jsonResponse, problemResponse, stubApi } from './test/mockApi';

function renderApp() {
  return render(<I18nProvider><App /></I18nProvider>);
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function loadApp() {
  renderApp();
  expect(await screen.findByText('ok', { selector: 'strong' })).toBeInTheDocument();
}

async function showSideView(label: string) {
  // UC-37: Plan es panel de trabajo principal; se abre desde la barra de actividad.
  if (label === 'Plan') {
    fireEvent.click(screen.getByRole('button', { name: 'Plan' }));
    return;
  }
  fireEvent.click(screen.getByRole('tab', { name: label }));
}

async function useLocalFolder() {
  await showSideView('Archivos locales');
  const files = screen.getByRole('tabpanel', { name: 'Archivos locales' });
  fireEvent.change(within(files).getByLabelText('Carpeta local'), { target: { value: 'C:\\scripts' } });
  fireEvent.click(within(files).getByRole('button', { name: 'Listar archivos' }));
  await within(files).findByText('C:\\scripts\\a.sql');
  await vi.waitFor(() =>
    expect(within(files).getByRole('button', { name: 'Usar selección' })).toBeEnabled());
  await act(async () => {
    fireEvent.click(within(files).getByRole('button', { name: 'Usar selección' }));
  });
  await vi.waitFor(() =>
    expect(within(screen.getByRole('contentinfo')).getByText(/1 de 0 seleccionados/)).toBeInTheDocument());
  await act(async () => {
    await Promise.resolve();
  });
}

async function chooseProfile() {
  await showSideView('Conexión');
  const connection = screen.getByRole('tabpanel', { name: 'Conexión' });
  fireEvent.change(within(connection).getByLabelText('Perfil guardado'), { target: { value: 'local' } });
}

async function buildAndSelect() {
  await showSideView('Plan');
  const plan = screen.getByRole('tabpanel', { name: 'Plan' });
  fireEvent.click(within(plan).getByRole('button', { name: 'Calcular plan' }));
  fireEvent.click(await within(plan).findByRole('button', { name: 'C:\\scripts\\a.sql' }));
  const editor = screen.getByRole('region', { name: 'Editor' });
  await vi.waitFor(() =>
    expect(within(editor).getByLabelText('Contenido del script')).toHaveValue('select 1;'));
}

function callsTo(path: string, method?: string) {
  return vi.mocked(globalThis.fetch).mock.calls.filter(([input, init]) =>
    String(input).startsWith(path) && (!method || init?.method === method));
}

function executionPanel() {
  return screen.getByRole('tabpanel', { name: 'Ejecución' });
}

/** UC-40b: abre la derecha-medio (Preview/IA) desde su tira si está cerrada. */
async function openRightMiddle() {
  if (!document.querySelector('.dock-panel-right-middle')) {
    const strip = document.querySelector('.dock-strip-right-middle .dock-strip-button') as HTMLElement | null;
    if (strip) fireEvent.click(strip);
  }
  await vi.waitFor(() =>
    expect(document.querySelector('.dock-panel-right-middle')).not.toBeNull());
}

function previewZone(): HTMLElement {
  return document.querySelector('.dock-panel-right-middle') as HTMLElement;
}

it('muestra un shell por tabs sin pasos guiados', async () => {
  stubApi();
  await loadApp();

  expect(screen.getByRole('tabpanel', { name: 'Archivos locales' })).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Editor' })).toBeInTheDocument();
  expect(screen.queryByRole('navigation', { name: 'Pasos del flujo' })).toBeNull();

  await showSideView('Conexión');
  expect(screen.getByRole('form', { name: 'Conexión a base de datos' })).toBeInTheDocument();

  await showSideView('Historial');
  expect(screen.getByRole('tabpanel', { name: 'Historial' })).toBeInTheDocument();
});

it('explora el arbol de carpetas y elige una sin escribir la ruta', async () => {
  stubApi();
  await loadApp();

  const files = screen.getByRole('tabpanel', { name: 'Archivos locales' });
  expect(await within(files).findByText(/Raíces permitidas/)).toBeInTheDocument();
  fireEvent.click(within(files).getByRole('button', { name: 'Explorar' }));

  fireEvent.click(await within(files).findByRole('button', { name: 'scripts' }));
  await vi.waitFor(() =>
    expect(within(files).getByLabelText('Carpeta local')).toHaveValue('C:\\scripts'));
  expect(await within(files).findByText('C:\\scripts\\a.sql')).toBeInTheDocument();
  expect(callsTo('/api/scripts/browse').length).toBeGreaterThanOrEqual(1);
  expect(callsTo('/api/scripts/list').length).toBeGreaterThanOrEqual(1);
});

it('precarga la carpeta persistida y la lista al montar', async () => {
  localStorage.setItem('rewinddb.workspace', JSON.stringify({
    scriptsFolder: 'C:\\scripts', rollbackFolder: '', sourceFolder: null,
    selectedPaths: null, providerId: '', database: '',
  }));
  stubApi();
  await loadApp();

  const files = screen.getByRole('tabpanel', { name: 'Archivos locales' });
  expect(await within(files).findByText('C:\\scripts\\a.sql')).toBeInTheDocument();
  expect(within(files).getByLabelText('Carpeta local')).toHaveValue('C:\\scripts');
});

it('lista la carpeta local y envia la seleccion al plan', async () => {
  stubApi();
  await loadApp();

  const files = screen.getByRole('tabpanel', { name: 'Archivos locales' });
  fireEvent.change(within(files).getByLabelText('Carpeta local'), { target: { value: 'C:\\scripts' } });
  fireEvent.click(within(files).getByRole('button', { name: 'Listar archivos' }));
  expect(await within(files).findByText('C:\\scripts\\a.sql')).toBeInTheDocument();

  await vi.waitFor(() =>
    expect(within(files).getByRole('button', { name: 'Usar selección' })).toBeEnabled());
  fireEvent.click(within(files).getByRole('button', { name: 'Usar selección' }));
  await showSideView('Plan');
  await vi.waitFor(() =>
    expect(screen.getByRole('textbox', { name: 'Carpeta de scripts' })).toHaveValue('C:\\scripts'));
  await vi.waitFor(() =>
    expect(screen.getByRole('button', { name: 'Calcular plan' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Calcular plan' }));

  await vi.waitFor(() => expect(callsTo('/api/plans').length).toBe(1));
  const call = callsTo('/api/plans')[0];
  const body = JSON.parse(String(call?.[1]?.body)) as { selectedPaths?: string[] };
  expect(body.selectedPaths).toContain('C:\\scripts\\a.sql');
});

it('guarda el editor, aplica con confirmacion y registra el historial', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  const editor = screen.getByRole('region', { name: 'Editor' });
  fireEvent.change(within(editor).getByLabelText('Contenido del script'), { target: { value: 'select 9;' } });
  fireEvent.click(within(editor).getByRole('button', { name: 'Guardar' }));
  await vi.waitFor(() => expect(callsTo('/api/scripts/content', 'PUT').length).toBe(1));

  const execution = executionPanel();
  fireEvent.click(within(execution).getByRole('button', { name: 'Aplicar plan…' }));
  fireEvent.click(within(execution).getByRole('button', { name: 'Confirmar apply' }));
  expect((await within(execution).findAllByText('Aplicado correctamente')).length).toBeGreaterThan(0);

  await showSideView('Historial');
  const history = screen.getByRole('tabpanel', { name: 'Historial' });
  expect(await within(history).findByRole('button', { name: 'Repetir' })).toBeInTheDocument();
});

it('inserta la sugerencia de IA como rollback y la guarda sin aplicarla', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  await openRightMiddle();
  const zone = previewZone();
  fireEvent.click(within(zone).getByRole('button', { name: 'Sugerir rollback' }));
  expect(await within(zone).findByLabelText('Rollback sugerido')).toHaveValue('delete from t;');
  expect(callsTo('/api/apply').length).toBe(0);

  fireEvent.click(within(zone).getByRole('button', { name: 'Insertar en el editor' }));
  const editor = screen.getByRole('region', { name: 'Editor' });
  fireEvent.click(within(editor).getByRole('button', { name: 'Guardar rollback' }));
  await vi.waitFor(() => expect(callsTo('/api/scripts/rollback').length).toBe(1));
});

it('muestra el error cuando la carpeta esta fuera de las raices', async () => {
  stubApi({ 'GET /api/scripts/list': problemResponse('Ruta fuera de raiz', 400) });
  await loadApp();
  const files = screen.getByRole('tabpanel', { name: 'Archivos locales' });
  fireEvent.change(within(files).getByLabelText('Carpeta local'), { target: { value: 'C:\\otra' } });
  fireEvent.click(within(files).getByRole('button', { name: 'Listar archivos' }));
  expect(await within(files).findByRole('alert')).toHaveTextContent('Ruta fuera de raiz');
});

it('el manual guia paso a paso con capturas y navegacion', async () => {
  stubApi();
  await loadApp();

  fireEvent.click(screen.getAllByRole('button', { name: 'Manual de usuario' })[0]);
  const manual = await screen.findByRole('dialog', { name: 'Guía rápida de RewindDB' });

  expect(within(manual).getByText(/Elegí el preset SQLite en memoria/)).toBeInTheDocument();
  expect(within(manual).getByText(/Nada queda aplicado hasta que confirmás/)).toBeInTheDocument();
  expect(within(manual).getByAltText(/Consola de pruebas con la grilla de resultados/))
    .toHaveAttribute('src', '/manual/manual-first.png');
  expect(within(manual).getByText('1 de 13')).toBeInTheDocument();

  fireEvent.click(within(manual).getByRole('button', { name: 'Siguiente' }));
  expect(await within(manual).findByText(/Marcá los scripts que vas a usar/)).toBeInTheDocument();
  expect(within(manual).getByText('2 de 13')).toBeInTheDocument();
});

it('abre el manual integrado y documenta seguridad y reversibilidad', async () => {
  stubApi();
  await loadApp();

  fireEvent.click(screen.getAllByRole('button', { name: 'Manual de usuario' })[0]);
  const manual = await screen.findByRole('dialog', { name: 'Guía rápida de RewindDB' });
  expect(within(manual).getByRole('tab', { name: 'Tu primera prueba en 2 minutos' })).toHaveAttribute('aria-selected', 'true');
  expect(within(manual).getAllByText(/SELECT 1;/).length).toBeGreaterThan(0);
  fireEvent.click(within(manual).getByRole('tab', { name: 'Seguridad por diseño' }));
  expect(within(manual).getAllByText(/Las rutas se validan en el servidor/).length).toBeGreaterThan(0);
  fireEvent.click(within(manual).getByRole('tab', { name: 'Siempre puedes volver' }));
  expect(within(manual).getByText(/La prueba se descarta o expira/)).toBeInTheDocument();
  expect(within(manual).getByText(/GUI tipo IDE/)).toBeInTheDocument();
  expect(within(manual).getByText('Ctrl + S')).toBeInTheDocument();

  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('abre la paleta de comandos con el teclado y cambia el idioma', async () => {
  stubApi();
  await loadApp();

  fireEvent.keyDown(window, { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true });
  const palette = await screen.findByRole('dialog', { name: 'Paleta de comandos' });
  fireEvent.change(within(palette).getByLabelText('Buscar acción…'), { target: { value: 'Idioma' } });
  fireEvent.click(within(palette).getByRole('button', { name: /Idioma/ }));

  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByLabelText('Language')).toHaveValue('en');
  expect(screen.getByRole('tabpanel', { name: 'Local files' })).toBeInTheDocument();
});

it('ofrece un borrador ejecutable y presets para probar sin servidor', async () => {
  stubApi();
  await loadApp();

  const editor = screen.getByRole('region', { name: 'Editor' });
  expect(within(editor).getByLabelText('Contenido del script')).toHaveValue('SELECT 1;\n');

  await showSideView('Conexión');
  fireEvent.click(screen.getByRole('button', { name: 'SQLite en memoria' }));
  expect(screen.getByRole('contentinfo')).toHaveTextContent('sqlite');
  expect(screen.getByLabelText('Motor')).toHaveValue('sqlite');
});

it('alterna tabs inferiores sin perder la consola de pruebas', async () => {
  stubApi();
  await loadApp();

  fireEvent.click(screen.getByRole('tab', { name: /Consola SQL|Consola de pruebas/ }));
  await vi.waitFor(() =>
    expect(document.querySelector('.dock-panel-bottom-middle')).not.toBeNull());
  const zone = document.querySelector('.dock-panel-bottom-middle') as HTMLElement;
  expect(within(zone).getByRole('button', { name: 'Probar (abrir transacción)' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('tab', { name: 'Ejecución' }));
  expect(screen.getByRole('tab', { name: 'Ejecución' })).toHaveAttribute('aria-selected', 'true');
});

it('conserva el buffer al cambiar entre tabs de documentos', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  const editor = screen.getByRole('region', { name: 'Editor' });
  fireEvent.change(within(editor).getByLabelText('Contenido del script'), { target: { value: 'select 42;' } });
  fireEvent.click(within(editor).getByRole('tab', { name: 'Borrador SQL' }));
  expect(within(editor).getByLabelText('Contenido del script')).toHaveValue('SELECT 1;\n');
  fireEvent.click(within(editor).getByRole('tab', { name: /a\.sql/ }));
  await vi.waitFor(() =>
    expect(within(editor).getByLabelText('Contenido del script')).toHaveValue('select 42;'));
});

it('ejecuta una prueba desde el editor y muestra el resultado', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  const editor = screen.getByRole('region', { name: 'Editor' });
  fireEvent.click(within(editor).getByRole('button', { name: 'Ejecutar prueba' }));

  await vi.waitFor(() =>
    expect(document.querySelector('.dock-panel-bottom-middle')).not.toBeNull());
  const zone = document.querySelector('.dock-panel-bottom-middle') as HTMLElement;
  expect(zone).toHaveTextContent('select 1');
  await vi.waitFor(() =>
    expect(callsTo('/api/trials', 'POST').length).toBeGreaterThanOrEqual(2));
});

it('analiza el impacto desde el editor sin abrir el panel a mano', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  const editor = screen.getByRole('region', { name: 'Editor' });
  fireEvent.click(within(editor).getByRole('button', { name: 'Analizar impacto' }));

  await openRightMiddle();
  const zone = previewZone();
  expect(await within(zone).findByText(/Revisar/)).toBeInTheDocument();
  expect(callsTo('/api/preview', 'POST').length).toBe(1);
});

it('aplica desde el editor solo tras la confirmación existente', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  const editor = screen.getByRole('region', { name: 'Editor' });
  fireEvent.click(within(editor).getByRole('button', { name: 'Aplicar plan…' }));

  const execution = executionPanel();
  expect(await within(execution).findByRole('button', { name: 'Confirmar apply' })).toBeInTheDocument();
  expect(callsTo('/api/apply', 'POST').length).toBe(0);

  fireEvent.click(within(execution).getByRole('button', { name: 'Confirmar apply' }));
  expect((await within(execution).findAllByText('Aplicado correctamente')).length).toBeGreaterThan(0);
});

it('muestra iconos en las acciones principales del editor', async () => {
  stubApi();
  await loadApp();

  const editor = screen.getByRole('region', { name: 'Editor' });
  for (const label of ['Analizar impacto', 'Ejecutar prueba', 'Aplicar plan…']) {
    expect(within(editor).getByRole('button', { name: label }).querySelector('svg')).not.toBeNull();
  }
});

it('inserta un snippet del motor activo sin ejecutar nada', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await showSideView('Snippets');

  const panel = screen.getByRole('tabpanel', { name: 'Snippets' });
  expect(within(panel).getByText(/current_database/)).toBeInTheDocument();
  fireEvent.click(within(panel).getAllByRole('button', { name: 'Insertar en el editor' })[0]);

  const editor = screen.getByRole('region', { name: 'Editor' });
  expect((within(editor).getByLabelText('Contenido del script') as HTMLTextAreaElement).value).toContain('current_database()');
  expect(callsTo('/api/apply', 'POST').length).toBe(0);
});

it('avisa que falta elegir motor en el panel de snippets', async () => {
  stubApi();
  await loadApp();
  await showSideView('Snippets');

  const panel = screen.getByRole('tabpanel', { name: 'Snippets' });
  expect(within(panel).getByText('Elegí un motor en Conexión para ver sus snippets.')).toBeInTheDocument();
});

it('guarda el perfil actual sin contrasena y lo muestra en la lista', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();

  const connection = screen.getByRole('tabpanel', { name: 'Conexión' });
  fireEvent.change(within(connection).getByLabelText('Guardar perfil como'), { target: { value: 'nuevo' } });
  fireEvent.click(within(connection).getByRole('button', { name: 'Guardar perfil' }));

  expect(await within(connection).findByText('Perfil guardado.')).toBeInTheDocument();
  expect(within(connection).getByRole('button', { name: 'Usar nuevo' })).toBeInTheDocument();
  expect(callsTo('/api/profiles', 'POST').length).toBe(1);
  expect(String(callsTo('/api/profiles', 'POST')[0][1]?.body)).not.toMatch(/"password"\s*:/i);
});

it('crea un proyecto y lo usa precargando las carpetas', async () => {
  stubApi();
  await loadApp();
  await showSideView('Conexión');

  const connection = screen.getByRole('tabpanel', { name: 'Conexión' });
  fireEvent.change(within(connection).getByLabelText('Nombre del proyecto'), { target: { value: 'nuevo-proyecto' } });
  fireEvent.change(within(connection).getByLabelText('Perfil de conexión'), { target: { value: 'local' } });
  fireEvent.change(within(connection).getByLabelText('Carpeta de scripts'), { target: { value: 'C:\\scripts' } });
  fireEvent.click(within(connection).getByRole('button', { name: 'Guardar proyecto' }));

  expect(await within(connection).findByText('Proyecto guardado.')).toBeInTheDocument();
  expect(callsTo('/api/projects', 'POST').length).toBe(1);

  fireEvent.click(within(connection).getByRole('button', { name: 'Usar nuevo-proyecto' }));
  await showSideView('Plan');
  const plan = screen.getByRole('tabpanel', { name: 'Plan' });
  await vi.waitFor(() =>
    expect(within(plan).getByLabelText('Carpeta de scripts')).toHaveValue('C:\\scripts'));
});

it('elimina un perfil guardado y actualiza la lista', async () => {
  stubApi();
  await loadApp();
  await showSideView('Conexión');

  const connection = screen.getByRole('tabpanel', { name: 'Conexión' });
  fireEvent.click(within(connection).getByRole('button', { name: 'Eliminar local' }));

  expect(await within(connection).findByText('Perfil eliminado.')).toBeInTheDocument();
  expect(callsTo('/api/profiles/local', 'DELETE').length).toBe(1);
  await vi.waitFor(() =>
    expect(within(connection).queryByRole('button', { name: 'Eliminar local' })).toBeNull());
});

it('prueba la conexion de un servicio y muestra el detalle', async () => {
  stubApi();
  await loadApp();
  await showSideView('Orígenes remotos');

  const panel = screen.getByRole('tabpanel', { name: 'Orígenes remotos' });
  expect(await within(panel).findByText('Configurado en esta sesión')).toBeInTheDocument();
  expect(within(panel).getByText('Configurado por entorno')).toBeInTheDocument();

  const tokenInput = within(panel).getByLabelText('Token (PAT) GitHub');
  expect(tokenInput).toHaveAttribute('type', 'password');
  fireEvent.change(tokenInput, { target: { value: 'token-de-prueba' } });
  fireEvent.click(within(panel).getByRole('button', { name: 'Probar conexión GitHub' }));

  expect(await within(panel).findByText('Conectado como octocat')).toBeInTheDocument();
  expect(callsTo('/api/sources/connections/github', 'POST').length).toBe(1);
  expect(within(panel).getByRole('button', { name: 'Quitar de la sesión GitHub' })).toBeInTheDocument();
  expect((tokenInput as HTMLInputElement).value).toBe('');
});

it('abre la ayuda de tokens desde Origenes remotos en la pestana correcta', async () => {
  stubApi();
  await loadApp();
  await showSideView('Orígenes remotos');

  const panel = screen.getByRole('tabpanel', { name: 'Orígenes remotos' });
  fireEvent.click(within(panel).getByRole('button', { name: '¿Cómo obtengo el token?' }));

  const manual = await screen.findByRole('dialog', { name: 'Guía rápida de RewindDB' });
  expect(within(manual).getByRole('tab', { name: 'Tokens de conexión' })).toHaveAttribute('aria-selected', 'true');
  expect(within(manual).getByText(/Fine-grained tokens/)).toBeInTheDocument();
  expect(within(manual).getByText(/Code = Read/)).toBeInTheDocument();
  expect(within(manual).getByText(/read_api/)).toBeInTheDocument();
});

it('muestra solo las opciones del origen seleccionado y envia solo esas', async () => {
  stubApi();
  await loadApp();
  await showSideView('Orígenes remotos');

  const panel = screen.getByRole('tabpanel', { name: 'Orígenes remotos' });
  const origin = within(panel).getByLabelText('Origen');

  // azure-shelveset (por defecto): Organización en la tarjeta de conexión + en el formulario.
  await vi.waitFor(() =>
    expect(within(panel).getAllByLabelText('Organización')).toHaveLength(2));
  expect(within(panel).queryByLabelText('Propietario')).toBeNull();

  fireEvent.change(origin, { target: { value: 'gitlab-mr' } });
  expect(within(panel).getByLabelText('Proyecto')).toBeInTheDocument();
  // Servidor aparece en la tarjeta GitLab y en el formulario: dos campos.
  const hostInputs = within(panel).getAllByLabelText('Servidor');
  expect(hostInputs).toHaveLength(2);
  expect(within(panel).queryByLabelText('Propietario')).toBeNull();
  expect(within(panel).queryByLabelText('Ruta')).toBeNull();

  fireEvent.change(hostInputs[1], { target: { value: 'https://gitlab.example.com' } });
  fireEvent.click(within(panel).getByRole('button', { name: 'Buscar cambios' }));
  await vi.waitFor(() => expect(callsTo('/api/sources/changes', 'POST').length).toBe(1));
  const body = JSON.parse(String(callsTo('/api/sources/changes', 'POST')[0][1]?.body)) as
    { sourceId: string; options?: Record<string, string> };
  expect(body.sourceId).toBe('gitlab-mr');
  expect(body.options).toEqual({ host: 'https://gitlab.example.com' });

  fireEvent.change(origin, { target: { value: 'git-local' } });
  expect(within(panel).getByLabelText('Ruta')).toBeInTheDocument();
  expect(within(panel).getAllByLabelText('Servidor')).toHaveLength(1);
});

it('la barra de estado abre Conexion y Plan y guarda desde los cambios sin guardar', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  const statusBar = screen.getByRole('contentinfo');
  fireEvent.click(within(statusBar).getByRole('button', { name: /Motor:/ }));
  expect((document.getElementById('panel-connection') as HTMLElement).hidden).toBe(false);

  fireEvent.click(within(statusBar).getByRole('button', { name: /de \d+ seleccionados/ }));
  expect((document.getElementById('panel-plan') as HTMLElement).hidden).toBe(false);

  const editor = screen.getByRole('region', { name: 'Editor' });
  fireEvent.change(within(editor).getByLabelText('Contenido del script'), { target: { value: 'select 7;' } });
  fireEvent.click(within(statusBar).getByRole('button', { name: /Hay cambios sin guardar/ }));
  await vi.waitFor(() => expect(callsTo('/api/scripts/content', 'PUT').length).toBe(1));
});

it('persiste las preferencias del editor', async () => {
  stubApi();
  await loadApp();

  const editor = screen.getByRole('region', { name: 'Editor' });
  fireEvent.change(within(editor).getByLabelText('Tamaño de fuente'), { target: { value: '16' } });
  fireEvent.click(within(editor).getByLabelText('Ajuste de línea'));

  const stored = JSON.parse(localStorage.getItem('rewinddb.editorPrefs') ?? '{}') as Record<string, unknown>;
  expect(stored).toMatchObject({ fontSize: 16, wordWrap: true, minimap: true });
});

it('prueba la conexion real y muestra la reversibilidad DDL', async () => {
  stubApi();
  await loadApp();
  await showSideView('Conexión');
  fireEvent.click(screen.getByRole('button', { name: 'SQLite en memoria' }));

  const panel = screen.getByRole('tabpanel', { name: 'Conexión' });
  fireEvent.click(within(panel).getByRole('button', { name: 'Probar conexión' }));

  expect(await within(panel).findByText(/SQLite OK/)).toBeInTheDocument();
  expect(within(panel).getByText(/DDL reversible \(transaccional\)/)).toBeInTheDocument();
  expect(callsTo('/api/connections/test', 'POST').length).toBe(1);
  const body = JSON.parse(String(callsTo('/api/connections/test', 'POST')[0][1]?.body)) as Record<string, unknown>;
  expect(body).toMatchObject({ providerId: 'sqlite', database: ':memory:' });
  expect(body).not.toHaveProperty('password');
});

it('abre un archivo desde el arbol y lo carga en el editor', async () => {
  stubApi();
  await loadApp();

  const files = screen.getByRole('tabpanel', { name: 'Archivos locales' });
  fireEvent.click(within(files).getByRole('button', { name: 'Explorar' }));
  fireEvent.click(await within(files).findByRole('button', { name: 'Explorar: scripts' }));
  fireEvent.click(await within(files).findByRole('button', { name: '01_demo.sql' }));

  const editor = screen.getByRole('region', { name: 'Editor' });
  await vi.waitFor(() =>
    expect(within(editor).getByLabelText('Contenido del script')).toHaveValue('select 1;'));
  expect(callsTo('/api/scripts/content').length).toBeGreaterThanOrEqual(1);
});

it('filtra, crea un .sql, refresca conservando marcas y recuerda recientes', async () => {
  stubApi();
  await loadApp();
  await useLocalFolder();

  const files = screen.getByRole('tabpanel', { name: 'Archivos locales' });
  expect(JSON.parse(localStorage.getItem('rewinddb.recentFolders') ?? '[]')).toContain('C:\\scripts');

  const include = within(files).getByLabelText('Incluir a.sql');
  fireEvent.click(include);
  expect(include).not.toBeChecked();
  fireEvent.click(within(files).getByRole('button', { name: 'Actualizar' }));
  await vi.waitFor(() => expect(callsTo('/api/scripts/list').length).toBeGreaterThanOrEqual(2));
  expect(within(files).getByLabelText('Incluir a.sql')).not.toBeChecked();

  fireEvent.change(within(files).getByLabelText('Filtrar por nombre'), { target: { value: 'zzz' } });
  expect(within(files).queryByText('C:\\scripts\\a.sql')).toBeNull();
  fireEvent.change(within(files).getByLabelText('Filtrar por nombre'), { target: { value: '' } });
  expect(within(files).getByText('C:\\scripts\\a.sql')).toBeInTheDocument();

  fireEvent.change(within(files).getByLabelText('Nuevo archivo'), { target: { value: 'nuevo_test' } });
  fireEvent.click(within(files).getByRole('button', { name: 'Crear' }));
  expect(await within(files).findByText('Archivo creado.')).toBeInTheDocument();
  expect(callsTo('/api/scripts/content', 'PUT').length).toBe(1);
  const body = JSON.parse(String(callsTo('/api/scripts/content', 'PUT')[0][1]?.body)) as { path: string };
  expect(body.path).toContain('nuevo_test.sql');
});

it('explora carpetas en el Plan, selecciona en masa y refresca al guardar', async () => {
  stubApi();
  await loadApp();
  await showSideView('Plan');

  const plan = screen.getByRole('tabpanel', { name: 'Plan' });
  fireEvent.click(within(plan).getByRole('button', { name: 'Explorar: Carpeta de scripts' }));
  fireEvent.click(await within(plan).findByRole('button', { name: 'scripts' }));
  await vi.waitFor(() =>
    expect(within(plan).getByLabelText('Carpeta de scripts')).toHaveValue('C:\\scripts'));

  fireEvent.click(within(plan).getByRole('button', { name: 'Calcular plan' }));
  expect(await within(plan).findByText(/1 scripts · 1 seleccionados · 1 con rollback · 0 sin rollback/)).toBeInTheDocument();

  fireEvent.click(within(plan).getByRole('button', { name: 'Ninguno' }));
  expect(screen.getByRole('contentinfo')).toHaveTextContent('0 de 1 seleccionados');
  fireEvent.click(within(plan).getByRole('button', { name: 'Invertir selección' }));
  expect(screen.getByRole('contentinfo')).toHaveTextContent('1 de 1 seleccionados');

  fireEvent.click(await within(plan).findByRole('button', { name: 'C:\\scripts\\a.sql' }));
  const editor = screen.getByRole('region', { name: 'Editor' });
  await vi.waitFor(() =>
    expect(within(editor).getByLabelText('Contenido del script')).toHaveValue('select 1;'));
  fireEvent.change(within(editor).getByLabelText('Contenido del script'), { target: { value: 'select 9;' } });
  fireEvent.click(within(editor).getByRole('button', { name: 'Guardar' }));
  await vi.waitFor(() => expect(callsTo('/api/plans', 'POST').length).toBeGreaterThanOrEqual(2));
  // El documento sigue abierto y ya no está sucio tras el refresco.
  expect(within(editor).getByLabelText('Contenido del script')).toHaveValue('select 9;');
  expect(screen.getByRole('contentinfo')).toHaveTextContent('Script guardado.');
});

it('formatea el SQL del borrador sin tocar el resto', async () => {
  stubApi();
  await loadApp();

  const editor = screen.getByRole('region', { name: 'Editor' });
  fireEvent.change(within(editor).getByLabelText('Contenido del script'), { target: { value: 'select 1 from t' } });
  fireEvent.click(within(editor).getByRole('button', { name: 'Formatear SQL' }));
  expect(within(editor).getByLabelText('Contenido del script')).toHaveValue('SELECT 1\nFROM t\n');
});

it('guarda una copia con Guardar como sin salir del editor', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  const editor = screen.getByRole('region', { name: 'Editor' });
  fireEvent.click(within(editor).getByRole('button', { name: 'Guardar como…' }));
  fireEvent.change(within(editor).getByLabelText('Nombre del archivo'), { target: { value: 'copia' } });
  fireEvent.click(within(editor).getAllByRole('button', { name: 'Guardar' })[1]);

  await vi.waitFor(() => expect(callsTo('/api/scripts/content', 'PUT').length).toBe(1));
  const body = JSON.parse(String(callsTo('/api/scripts/content', 'PUT')[0][1]?.body)) as { path: string };
  expect(body.path).toContain('copia.sql');
  await vi.waitFor(() =>
    expect(within(editor).queryByLabelText('Nombre del archivo')).toBeNull());
});

it('detecta cambios externos: recarga limpio y avisa con borrador', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  let external = 'select 99;';
  const original = vi.mocked(globalThis.fetch);
  vi.stubGlobal('fetch', vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith('/api/scripts/content?path=') && url.includes('a.sql') && !url.includes('rollback')) {
      return jsonResponse({ path: 'C:\\scripts\\a.sql', content: external });
    }
    return original(input, init);
  }));

  const editor = screen.getByRole('region', { name: 'Editor' });
  fireEvent.focus(window);
  await vi.waitFor(() =>
    expect(within(editor).getByLabelText('Contenido del script')).toHaveValue('select 99;'));

  fireEvent.change(within(editor).getByLabelText('Contenido del script'), { target: { value: 'select 5;' } });
  external = 'select 100;';
  fireEvent.focus(window);
  expect(await within(editor).findByText(/El archivo cambió en disco/)).toBeInTheDocument();
  fireEvent.click(within(editor).getByRole('button', { name: 'Mantener mi versión' }));
  expect(within(editor).getByLabelText('Contenido del script')).toHaveValue('select 5;');
});

it('muestra resultados por script y reintenta solo los fallidos', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  const execution = executionPanel();
  fireEvent.click(within(execution).getByRole('button', { name: 'Aplicar plan…' }));
  fireEvent.click(within(execution).getByRole('button', { name: 'Confirmar apply' }));
  expect((await within(execution).findAllByText('boom')).length).toBeGreaterThan(0);
  expect(within(execution).getByText('Error')).toBeInTheDocument();

  fireEvent.click(within(execution).getByRole('button', { name: 'Reintentar fallidos' }));
  fireEvent.click(await within(execution).findByRole('button', { name: 'Confirmar apply' }));
  await vi.waitFor(() => expect(callsTo('/api/apply', 'POST').length).toBe(2));
  const body = JSON.parse(String(callsTo('/api/apply', 'POST')[1][1]?.body)) as
    { selectedPaths?: string[] };
  expect(body.selectedPaths).toHaveLength(1);
  expect(body.selectedPaths![0]).toContain('b.sql');
});

it('envia dryRun cuando la simulacion esta tildada', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  const execution = executionPanel();
  fireEvent.click(within(execution).getByLabelText(/Simulación \(dry-run\)/));
  fireEvent.click(within(execution).getByRole('button', { name: 'Aplicar plan…' }));
  fireEvent.click(within(execution).getByRole('button', { name: 'Confirmar apply' }));
  await vi.waitFor(() => expect(callsTo('/api/apply', 'POST').length).toBe(1));
  const body = JSON.parse(String(callsTo('/api/apply', 'POST')[0][1]?.body)) as
    { options?: { dryRun?: boolean } };
  expect(body.options?.dryRun).toBe(true);
});

it('cancela una ejecucion en curso y muestra el aviso', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  const original = vi.mocked(globalThis.fetch);
  vi.stubGlobal('fetch', vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    if (String(input).startsWith('/api/apply')) {
      return await new Promise<Response>((_resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('timeout de prueba')), 10000);
        init?.signal?.addEventListener('abort', () => {
          clearTimeout(timer);
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    }
    return original(input, init);
  }));

  const execution = executionPanel();
  fireEvent.click(within(execution).getByRole('button', { name: 'Aplicar plan…' }));
  fireEvent.click(within(execution).getByRole('button', { name: 'Confirmar apply' }));
  const cancel = await within(execution).findByRole('button', { name: 'Cancelar ejecución' });
  fireEvent.click(cancel);
  expect(await within(execution).findByText(/Ejecución cancelada/)).toBeInTheDocument();
});

it('exporta el reporte de impacto a CSV', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  let captured: Blob | null = null;
  const urlTarget = URL as unknown as { createObjectURL: unknown; revokeObjectURL: unknown };
  urlTarget.createObjectURL = vi.fn((blob: Blob) => {
    captured = blob;
    return 'blob:preview';
  });
  urlTarget.revokeObjectURL = vi.fn();

  const editor = screen.getByRole('region', { name: 'Editor' });
  fireEvent.click(within(editor).getByRole('button', { name: 'Analizar impacto' }));
  await openRightMiddle();
  const zone = previewZone();
  expect(await within(zone).findByText(/Revisar/)).toBeInTheDocument();
  expect(within(zone).getByText(/Revisá los avisos/)).toBeInTheDocument();

  fireEvent.click(within(zone).getByRole('button', { name: 'Exportar reporte' }));
  const text = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(captured as unknown as Blob);
  });
  expect(text).toContain('a.sql');
  expect(text).toContain('Revisar');
  expect(text.split('\n')[0]).toContain('Script');
});

it('sin proveedor IA configurado avisa y deshabilita Sugerir', async () => {
  stubApi({
    'GET /api/ai/status': {
      providers: [
        { id: 'ollama', configured: false, detail: 'http://localhost:11434' },
        { id: 'gemini', configured: false, detail: 'REWINDDB_AI_KEY' },
      ],
    },
  });
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  await openRightMiddle();
  const zone = previewZone();
  expect(await within(zone).findByText(/Configurá un proveedor IA/)).toBeInTheDocument();
  expect(within(zone).getByRole('button', { name: 'Sugerir rollback' })).toBeDisabled();
});

it('carga el journal del servidor con filtro en Historial', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await showSideView('Historial');

  const history = screen.getByRole('tabpanel', { name: 'Historial' });
  fireEvent.click(within(history).getByRole('button', { name: 'Cargar journal' }));
  expect(await within(history).findByText('C:\\scripts\\a.sql')).toBeInTheDocument();
  expect(within(history).getByText('2026-12-07 10:00:00')).toBeInTheDocument();
  expect(callsTo('/api/journal/list', 'POST').length).toBe(1);

  fireEvent.change(within(history).getByLabelText('Filtrar por nombre'), { target: { value: 'b.sql' } });
  expect(within(history).queryByText('C:\\scripts\\a.sql')).toBeNull();
  expect(within(history).getByText('C:\\scripts\\b.sql')).toBeInTheDocument();
});

it('explora la carpeta de salida, previsualiza antes de materializar y guarda presets por origen', async () => {
  stubApi();
  await loadApp();
  await showSideView('Orígenes remotos');

  const panel = screen.getByRole('tabpanel', { name: 'Orígenes remotos' });
  const origin = within(panel).getByLabelText('Origen');

  // Preset: owner en github-branch, guardar, salir y volver.
  fireEvent.change(origin, { target: { value: 'github-branch' } });
  fireEvent.change(within(panel).getByLabelText('Propietario'), { target: { value: 'mi-owner' } });
  fireEvent.click(within(panel).getByRole('button', { name: 'Guardar preset' }));
  expect(await within(panel).findByText('Preset guardado para este origen.')).toBeInTheDocument();
  fireEvent.change(origin, { target: { value: 'git-local' } });
  fireEvent.change(origin, { target: { value: 'github-branch' } });
  await vi.waitFor(() =>
    expect(within(panel).getByLabelText('Propietario')).toHaveValue('mi-owner'));

  // Preview: buscar cambios, elegir conjunto y ver el contenido sin materializar.
  fireEvent.click(within(panel).getByRole('button', { name: 'Buscar cambios' }));
  const radio = await within(panel).findByRole('radio');
  fireEvent.click(radio);
  expect(await within(panel).findByText(/Vista previa antes de materializar/)).toBeInTheDocument();
  expect(within(panel).getByText('a.sql')).toBeInTheDocument();
  expect(within(panel).getByText('select 1;')).toBeInTheDocument();
  expect(callsTo('/api/sources/materialize', 'POST').length).toBe(0);

  // Explorador de salida: elegir la carpeta desde el árbol.
  fireEvent.click(within(panel).getByRole('button', { name: /Explorar: Carpeta de salida/ }));
  fireEvent.click(await within(panel).findByRole('button', { name: 'scripts' }));
  await vi.waitFor(() =>
    expect(within(panel).getByRole('textbox', { name: /Carpeta de salida/ })).toHaveValue('C:\\scripts'));
});

it('busca snippets y crea los propios persistentes', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await showSideView('Snippets');

  const panel = screen.getByRole('tabpanel', { name: 'Snippets' });
  fireEvent.change(within(panel).getByLabelText('Buscar snippets'), { target: { value: 'current_database' } });
  expect(within(panel).getAllByRole('button', { name: 'Insertar en el editor' })).toHaveLength(1);
  fireEvent.change(within(panel).getByLabelText('Buscar snippets'), { target: { value: '' } });

  fireEvent.click(within(panel).getByRole('button', { name: 'Nuevo snippet' }));
  fireEvent.change(within(panel).getByLabelText('Título'), { target: { value: 'Mi consulta' } });
  fireEvent.change(within(panel).getByLabelText('SQL'), { target: { value: 'SELECT 42;' } });
  fireEvent.click(within(panel).getByRole('button', { name: 'Guardar' }));
  expect(await within(panel).findByText('Mi consulta')).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem('rewinddb.customSnippets') ?? '[]')).toHaveLength(1);

  const insertButtons = within(panel).getAllByRole('button', { name: 'Insertar en el editor' });
  fireEvent.click(insertButtons[insertButtons.length - 1]);
  const editor = screen.getByRole('region', { name: 'Editor' });
  expect((within(editor).getByLabelText('Contenido del script') as HTMLTextAreaElement).value).toContain('SELECT 42;');

  fireEvent.click(within(panel).getByRole('button', { name: 'Eliminar Mi consulta' }));
  await vi.waitFor(() => expect(within(panel).queryByText('Mi consulta')).toBeNull());
  expect(JSON.parse(localStorage.getItem('rewinddb.customSnippets') ?? '[]')).toHaveLength(0);
});

it('la ayuda de Archivos abre el manual en su seccion', async () => {
  stubApi();
  await loadApp();

  const files = screen.getByRole('tabpanel', { name: 'Archivos locales' });
  fireEvent.click(within(files).getByRole('button', { name: 'Manual de usuario' }));
  const manual = await screen.findByRole('dialog', { name: 'Guía rápida de RewindDB' });
  expect(within(manual).getByRole('tab', { name: 'Archivos locales y selección' })).toHaveAttribute('aria-selected', 'true');
});

it('muestra los primeros pasos y los oculta persistiendo', async () => {
  stubApi();
  await loadApp();

  expect(screen.getByText('Primeros pasos')).toBeInTheDocument();
  expect(screen.getByText(/Elegí un motor o un preset en memoria/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Ocultar' }));
  expect(screen.queryByText('Primeros pasos')).toBeNull();
  expect(localStorage.getItem('rewinddb.onboardingDone')).toBe('1');
});

it('genera el rollback faltante desde la BD, lo revisa en la vista Rollback y lo guarda', async () => {
  stubApi({
    'POST /api/plans': {
      count: 1,
      scripts: [{ order: 1, path: 'C:\\scripts\\a.sql', selected: true, rollbackPath: null, origin: 'local' }],
    },
  });
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  const plan = screen.getByRole('tabpanel', { name: 'Plan' });
  fireEvent.click(within(plan).getByRole('button', { name: 'Generar: C:\\scripts\\a.sql' }));
  expect(await within(plan).findByRole('button', { name: 'Guardar generados (1)' })).toBeInTheDocument();
  expect(callsTo('/api/scripts/rollback', 'PUT').length).toBe(0);

  const editor = screen.getByRole('region', { name: 'Editor' });
  fireEvent.change(within(editor).getByLabelText('Vista'), { target: { value: 'rollback' } });
  expect(within(editor).getByLabelText('Contenido del rollback'))
    .toHaveValue('CREATE OR ALTER PROCEDURE dbo.usp_Vender AS SELECT 0;');

  fireEvent.click(within(plan).getByRole('button', { name: 'Guardar generados (1)' }));
  await vi.waitFor(() => expect(callsTo('/api/scripts/rollback', 'PUT').length).toBe(1));
});

it('compara el script contra la BD y usa el original como rollback', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  const editor = screen.getByRole('region', { name: 'Editor' });
  fireEvent.change(within(editor).getByLabelText('Contenido del script'), {
    target: { value: 'CREATE OR ALTER PROCEDURE dbo.usp_Vender AS SELECT 9;' },
  });
  fireEvent.click(within(editor).getByRole('button', { name: 'Comparar vs BD' }));
  expect(await within(editor).findByText(/El objeto existe en la BD \(dbo\.usp_Vender\)/)).toBeInTheDocument();

  fireEvent.click(within(editor).getByRole('button', { name: 'Usar original como rollback' }));
  expect(within(editor).getByLabelText('Contenido del rollback'))
    .toHaveValue('CREATE OR ALTER PROCEDURE dbo.usp_Vender AS SELECT 0;');
  expect(callsTo('/api/apply').length).toBe(0);
});

it('ejecuta solo la selección en la consola y crea el rollback desde la selección', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  const editor = screen.getByRole('region', { name: 'Editor' });
  const textarea = within(editor).getByLabelText('Contenido del script') as HTMLTextAreaElement;
  fireEvent.change(textarea, { target: { value: 'select 1; select 2;' } });
  textarea.selectionStart = 0;
  textarea.selectionEnd = 9;
  fireEvent.select(textarea);

  const runSelection = within(editor).getByRole('button', { name: 'Ejecutar selección' });
  await vi.waitFor(() => expect(runSelection).toBeEnabled());
  fireEvent.click(runSelection);
  const executeCalls = () => vi.mocked(globalThis.fetch).mock.calls
    .filter(([input]) => String(input).includes('/api/trials/trial-1/execute'));
  await vi.waitFor(() => expect(executeCalls().length).toBe(1));
  const body = String(executeCalls()[0]?.[1]?.body ?? '');
  expect(body).toContain('select 1;');
  expect(body).not.toContain('select 2');

  fireEvent.click(within(editor).getByRole('button', { name: 'Rollback con selección' }));
  const rollback = within(editor).getByLabelText('Contenido del rollback') as HTMLTextAreaElement;
  expect(rollback.value).toContain('delete from t;');
  expect(rollback.value).toContain('-- Agregado desde la selección');
  expect(rollback.value).toContain('select 1;');
});

it('reordena la secuencia con botones, la persiste y apply la respeta', async () => {
  stubApi({
    'POST /api/plans': {
      count: 2,
      scripts: [
        { order: 1, path: 'C:\\scripts\\a.sql', selected: true, rollbackPath: null, origin: 'local' },
        { order: 2, path: 'C:\\scripts\\b.sql', selected: false, rollbackPath: null, origin: 'local' },
      ],
    },
  });
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  const plan = screen.getByRole('tabpanel', { name: 'Plan' });
  expect(within(plan).getByText(/Raíz \(2\)/)).toBeInTheDocument();
  fireEvent.click(within(plan).getByLabelText('Incluir C:\\scripts\\b.sql'));
  fireEvent.click(within(plan).getByRole('button', { name: 'Bajar: C:\\scripts\\a.sql' }));

  const persisted = JSON.parse(localStorage.getItem('rewinddb.planOrder') ?? '[]') as string[];
  expect(persisted).toEqual(['C:\\scripts\\b.sql', 'C:\\scripts\\a.sql']);

  const execution = executionPanel();
  fireEvent.click(within(execution).getByRole('button', { name: 'Aplicar plan…' }));
  fireEvent.click(within(execution).getByRole('button', { name: 'Confirmar apply' }));
  await vi.waitFor(() => expect(callsTo('/api/apply').length).toBeGreaterThan(0));
  const body = JSON.parse(String(callsTo('/api/apply').at(-1)?.[1]?.body)) as { selectedPaths?: string[] };
  expect(body.selectedPaths).toEqual(['C:\\scripts\\b.sql', 'C:\\scripts\\a.sql']);
});

it('compara el original en BD contra el rollback en el editor dividido', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  const editor = screen.getByRole('region', { name: 'Editor' });
  fireEvent.change(within(editor).getByLabelText('Contenido del script'), {
    target: { value: 'CREATE OR ALTER PROCEDURE dbo.usp_Vender AS SELECT 9;' },
  });
  fireEvent.click(within(editor).getByRole('button', { name: 'Comparar vs BD' }));
  expect(await within(editor).findByText(/El objeto existe en la BD/)).toBeInTheDocument();

  fireEvent.click(within(editor).getByRole('radio', { name: 'Original vs rollback' }));
  expect(within(editor).getByLabelText('Contenido del rollback')).toHaveValue('delete from t;');
  expect(within(editor).getByText(/derecha rollback guardado/)).toBeInTheDocument();
  expect(callsTo('/api/apply').length).toBe(0);
});

it('arrastra con el puntero desde el handle y persiste el orden', async () => {
  stubApi({
    'POST /api/plans': {
      count: 2,
      scripts: [
        { order: 1, path: 'C:\\scripts\\a.sql', selected: true, rollbackPath: null, origin: 'local' },
        { order: 2, path: 'C:\\scripts\\b.sql', selected: true, rollbackPath: null, origin: 'local' },
      ],
    },
  });
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  const plan = screen.getByRole('tabpanel', { name: 'Plan' });
  const handle = within(plan).getByRole('button', { name: 'Arrastrar para reordenar: C:\\scripts\\a.sql' });
  fireEvent.pointerDown(handle, { clientY: 0 });
  fireEvent.pointerMove(window, { clientY: 9999 });
  fireEvent.pointerUp(window);

  await vi.waitFor(() =>
    expect(JSON.parse(localStorage.getItem('rewinddb.planOrder') ?? '[]'))
      .toEqual(['C:\\scripts\\b.sql', 'C:\\scripts\\a.sql']));
});

it('el panel de trabajo de la secuencia colapsa y persiste', async () => {
  stubApi();
  await loadApp();

  const plan = screen.getByRole('tabpanel', { name: 'Plan' });
  expect(within(plan).getByRole('button', { name: 'Calcular plan' })).toBeInTheDocument();
  fireEvent.click(within(plan).getByRole('button', { name: 'Contraer panel' }));
  expect(screen.queryByRole('button', { name: 'Calcular plan' })).toBeNull();

  const layout = JSON.parse(localStorage.getItem('rewinddb.layout.v1') ?? '{}') as {
    panels?: { plan?: { open?: boolean } };
  };
  expect(layout.panels?.plan?.open).toBe(false);

  const stripButton = [...document.querySelectorAll('.dock-strip-right .dock-strip-button')]
    .find((el) => el.getAttribute('title') === 'Plan') as HTMLElement;
  fireEvent.click(stripButton);
  expect(within(screen.getByRole('tabpanel', { name: 'Plan' }))
    .getByRole('button', { name: 'Calcular plan' })).toBeInTheDocument();
});

it('la barra de tareas muestra y oculta el Plan restaurandolo como estaba', async () => {
  stubApi();
  await loadApp();

  const bar = screen.getByRole('navigation', { name: 'Barra de tareas' });
  const planToggle = within(bar).getByRole('button', { name: /Plan/ });
  expect(planToggle).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('tabpanel', { name: 'Plan' })).toBeInTheDocument();

  fireEvent.click(planToggle);
  expect(screen.queryByRole('tabpanel', { name: 'Plan' })).toBeNull();
  const hidden = JSON.parse(localStorage.getItem('rewinddb.layout.v1') ?? '{}') as {
    panels?: { plan?: { open?: boolean; width?: number } };
    taskBar?: string[];
  };
  expect(hidden.panels?.plan?.open).toBe(false);
  expect(hidden.taskBar).toContain('plan');

  const strip = [...document.querySelectorAll('.dock-strip-right .dock-strip-button')]
    .find((el) => el.getAttribute('title') === 'Plan') as HTMLElement;
  fireEvent.click(strip);
  expect(screen.getByRole('tabpanel', { name: 'Plan' })).toBeInTheDocument();
  const shown = JSON.parse(localStorage.getItem('rewinddb.layout.v1') ?? '{}') as {
    panels?: { plan?: { open?: boolean } };
  };
  expect(shown.panels?.plan?.open).toBe(true);
});

it('la columna izquierda y el panel inferior persisten en el layout', async () => {
  stubApi();
  await loadApp();

  // Contraer la izquierda desde la barra de actividad.
  fireEvent.click(screen.getByRole('button', { name: 'Mostrar u ocultar barra lateral' }));
  await vi.waitFor(() => {
    const layout = JSON.parse(localStorage.getItem('rewinddb.layout.v1') ?? '{}') as {
      panels?: { left?: { open?: boolean } };
    };
    expect(layout.panels?.left?.open).toBe(false);
  });

  // Reabrir: el explorador vuelve con la vista activa.
  fireEvent.click(screen.getByRole('button', { name: 'Mostrar u ocultar barra lateral' }));
  const files = screen.getByRole('tabpanel', { name: 'Archivos locales' });
  expect(within(files).getByLabelText('Carpeta local')).toBeInTheDocument();

  // El inferior se contrae desde su header y persiste cerrado.
  const bottomDock = document.querySelector('.dock-panel-bottom') as HTMLElement;
  fireEvent.click(within(bottomDock).getByRole('button', { name: 'Contraer panel' }));
  await vi.waitFor(() => {
    const layout = JSON.parse(localStorage.getItem('rewinddb.layout.v1') ?? '{}') as {
      panels?: { bottom?: { open?: boolean } };
    };
    expect(layout.panels?.bottom?.open).toBe(false);
  });
  expect(screen.queryByRole('tabpanel', { name: 'Prueba' })).toBeNull();
});

it('las zonas medio nacen cerradas y se abren desde la barra persistiendo', async () => {
  stubApi();
  await loadApp();

  // Por defecto las tres zonas medio están cerradas (editor a ancho completo).
  expect(document.querySelector('.dock-panel-right-middle')).toBeNull();

  const bar = screen.getByRole('navigation', { name: 'Barra de tareas' });
  fireEvent.click(within(bar).getByRole('button', { name: /Mostrar u ocultar: Prueba/ }));

  const layout = JSON.parse(localStorage.getItem('rewinddb.layout.v1') ?? '{}') as {
    panels?: Record<string, { open?: boolean }>;
  };
  expect(layout.panels?.['bottom-middle']?.open).toBe(true);
  expect(document.querySelector('.dock-panel-bottom-middle')).not.toBeNull();
});

it('el menú de escritorio ejecuta los mismos comandos que la paleta', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  const menubar = screen.getByRole('menubar');
  fireEvent.click(menubar.querySelectorAll('.menu-bar-button')[3]);
  const menu = screen.getByRole('menu', { name: 'Ejecutar' });
  fireEvent.click(within(menu).getAllByRole('menuitemcheckbox')
    .find((el) => el.textContent?.includes('Aplicar plan'))!);

  const execution = screen.getByRole('tabpanel', { name: 'Ejecución' });
  expect(await within(execution).findByRole('button', { name: 'Confirmar apply' })).toBeInTheDocument();
  expect(callsTo('/api/apply', 'POST').length).toBe(0);
});

it('arrastra el header del Plan a otra zona y persiste la nueva zona', async () => {
  stubApi();
  await loadApp();

  const plan = screen.getByRole('tabpanel', { name: 'Plan' });
  const header = within(plan).getByRole('heading', { name: /Plan/ });
  fireEvent.pointerDown(header, { clientX: 10, clientY: 10 });
  fireEvent.pointerMove(window, { clientX: 60, clientY: 60 });

  // Overlay visible con las siete zonas (centro deshabilitada).
  const overlay = screen.getByRole('dialog', { name: 'Soltar acá para anclar' });
  expect(within(overlay).getAllByRole('button')).toHaveLength(7);
  expect(within(overlay).getByRole('button', { name: 'Centro (editor)' })).toBeDisabled();

  const target = within(overlay).getByRole('button', { name: 'Izquierda' });
  Object.defineProperty(target, 'getBoundingClientRect', {
    value: () => ({ left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100 }),
  });
  Object.defineProperty(document, 'elementFromPoint', {
    value: () => target,
    configurable: true,
  });
  fireEvent.pointerMove(window, { clientX: 50, clientY: 50 });
  fireEvent.pointerUp(window);

  await vi.waitFor(() => {
    const layout = JSON.parse(localStorage.getItem('rewinddb.layout.v1') ?? '{}') as {
      panels?: { plan?: { zone?: string; open?: boolean } };
    };
    expect(layout.panels?.plan?.zone).toBe('left');
    expect(layout.panels?.plan?.open).toBe(true);
  });
  expect(screen.queryByRole('dialog', { name: 'Soltar acá para anclar' })).toBeNull();
});

function layoutGuardado() {
  return JSON.parse(localStorage.getItem('rewinddb.layout.v1') ?? '{}') as {
    panels?: Record<string, { zone?: string; open?: boolean; height?: number; floating?: { x: number; y: number; width: number; height: number } }>;
    tabOrder?: string[];
    tabGroup?: Record<string, string>;
    floatingOrder?: string[];
  };
}

function abrirMenuVer() {
  const menubar = screen.getByRole('menubar');
  fireEvent.click(menubar.querySelectorAll('.menu-bar-button')[2]);
  return screen.getByRole('menu', { name: 'Ver' });
}

function clickEnMenu(menu: HTMLElement, texto: string) {
  const item = within(menu).getAllByRole('menuitemcheckbox')
    .find((el) => el.textContent?.includes(texto) ?? false);
  expect(item).toBeDefined();
  fireEvent.click(item!);
}

it('aplica el preset Escritura desde el menú Ver y persiste', async () => {
  stubApi();
  await loadApp();

  clickEnMenu(abrirMenuVer(), 'Preset de layout: Escritura');

  await vi.waitFor(() => {
    const layout = layoutGuardado();
    expect(layout.panels?.plan?.open).toBe(false);
    expect(layout.panels?.['left-middle']?.open).toBe(true);
    expect(layout.panels?.bottom?.open).toBe(false);
  });
  expect(screen.queryByRole('tabpanel', { name: 'Plan' })).toBeNull();
});

it('restablecer layout pide confirmación: cancelar conserva y aceptar vuelve a defaults', async () => {
  stubApi();
  await loadApp();

  clickEnMenu(abrirMenuVer(), 'Preset de layout: Ejecución');
  await vi.waitFor(() => expect(layoutGuardado().panels?.bottom?.height).toBe(280));

  vi.stubGlobal('confirm', vi.fn(() => false));
  clickEnMenu(abrirMenuVer(), 'Restablecer layout');
  expect(layoutGuardado().panels?.bottom?.height).toBe(280);

  vi.stubGlobal('confirm', vi.fn(() => true));
  clickEnMenu(abrirMenuVer(), 'Restablecer layout');
  await vi.waitFor(() => expect(layoutGuardado().panels?.bottom?.height).toBe(220));
});

it('reordena las pestañas del explorador con Alt+flecha y persiste', async () => {
  stubApi();
  await loadApp();

  fireEvent.keyDown(screen.getByRole('tab', { name: 'Archivos locales' }), { key: 'ArrowRight', altKey: true });

  await vi.waitFor(() => {
    const layout = layoutGuardado();
    expect(layout.tabOrder!.indexOf('sources')).toBeLessThan(layout.tabOrder!.indexOf('files'));
  });
  const sideTabs = document.querySelector('.side-tabs')!;
  const labels = [...sideTabs.querySelectorAll('[role="tab"]')].map((el) => el.textContent?.trim());
  expect(labels[0]).toContain('Orígenes');
  expect(labels[1]).toContain('Archivos locales');
});

it('arrastra una pestaña sobre otra para reordenarla en su grupo', async () => {
  stubApi();
  await loadApp();

  const historyTab = screen.getByRole('tab', { name: 'Historial' });
  fireEvent.pointerDown(historyTab, { clientX: 10, clientY: 10 });
  fireEvent.pointerMove(window, { clientX: 60, clientY: 10 });

  const filesTab = screen.getByRole('tab', { name: 'Archivos locales' });
  Object.defineProperty(document, 'elementFromPoint', {
    value: () => filesTab.closest('[data-tab-id]') ?? filesTab,
    configurable: true,
  });
  fireEvent.pointerMove(window, { clientX: 70, clientY: 10 });
  fireEvent.pointerUp(window);

  await vi.waitFor(() => {
    const layout = layoutGuardado();
    expect(layout.tabOrder!.indexOf('history')).toBeLessThan(layout.tabOrder!.indexOf('files'));
  });
});

it('mueve Historial al grupo inferior con el overlay de zonas y persiste', async () => {
  stubApi();
  await loadApp();

  fireEvent.click(screen.getByRole('button', { name: 'Mover pestaña Historial a otra zona…' }));
  const overlay = screen.getByRole('dialog', { name: 'Soltar acá para anclar' });
  // Sólo las zonas de los dos grupos están habilitadas.
  expect(within(overlay).getByRole('button', { name: 'Abajo' })).toBeEnabled();
  expect(within(overlay).getByRole('button', { name: 'Izquierda' })).toBeEnabled();
  expect(within(overlay).getByRole('button', { name: 'Derecha' })).toBeDisabled();

  fireEvent.click(within(overlay).getByRole('button', { name: 'Abajo' }));

  await vi.waitFor(() => {
    expect(layoutGuardado().tabGroup?.history).toBe('bottom');
  });
  const sideTabs = document.querySelector('.side-tabs')! as HTMLElement;
  expect(within(sideTabs).queryByRole('tab', { name: 'Historial' })).toBeNull();
  const historyPanel = screen.getByRole('tabpanel', { name: 'Historial' });
  expect(historyPanel).not.toHaveAttribute('hidden');
  expect(screen.queryByRole('dialog', { name: 'Soltar acá para anclar' })).toBeNull();
});

it('Esc cancela el movimiento de pestaña sin cambiar el grupo', async () => {
  stubApi();
  await loadApp();

  fireEvent.click(screen.getByRole('button', { name: 'Mover pestaña Historial a otra zona…' }));
  expect(screen.getByRole('dialog', { name: 'Soltar acá para anclar' })).toBeInTheDocument();

  fireEvent.keyDown(window, { key: 'Escape' });

  await vi.waitFor(() =>
    expect(screen.queryByRole('dialog', { name: 'Soltar acá para anclar' })).toBeNull());
  expect(layoutGuardado().tabGroup?.history).toBe('left');
});

it('desancla el Plan como flotante, persiste el rectángulo y ancla de nuevo', async () => {
  stubApi();
  await loadApp();

  const plan = screen.getByRole('tabpanel', { name: 'Plan' });
  fireEvent.click(within(plan).getByRole('button', { name: 'Desanclar (flotante)' }));

  await vi.waitFor(() => {
    const layout = layoutGuardado();
    expect(layout.panels?.plan?.floating?.width).toBe(460);
  });
  expect(document.querySelector('#panel-plan.dock-floating')).not.toBeNull();

  fireEvent.click(within(plan).getByRole('button', { name: 'Anclar panel' }));
  await vi.waitFor(() => {
    expect(layoutGuardado().panels?.plan?.floating).toBeUndefined();
  });
  expect(document.querySelector('#panel-plan.dock-floating')).toBeNull();
  expect(screen.getByRole('tabpanel', { name: 'Plan' })).toBeInTheDocument();
});

it('el z-order de flotantes persiste al tocar el de atrás y el doble clic ancla', async () => {
  stubApi();
  await loadApp();

  const plan = screen.getByRole('tabpanel', { name: 'Plan' });
  fireEvent.click(within(plan).getByRole('button', { name: 'Desanclar (flotante)' }));
  const bottomSection = document.getElementById('panel-bottom')! as HTMLElement;
  fireEvent.click(within(bottomSection).getByRole('button', { name: 'Desanclar (flotante)' }));

  await vi.waitFor(() => expect(layoutGuardado().floatingOrder).toEqual(['plan', 'bottom']));

  // Tocar el Plan (el de atrás) lo trae al frente y persiste.
  fireEvent.pointerDown(within(plan).getByRole('heading', { name: /Plan/ }));
  await vi.waitFor(() => expect(layoutGuardado().floatingOrder).toEqual(['bottom', 'plan']));

  const planEl = document.getElementById('panel-plan')! as HTMLElement;
  const bottomEl = document.getElementById('panel-bottom')! as HTMLElement;
  expect(planEl).toHaveClass('dock-floating-active');
  expect(Number(planEl.style.zIndex)).toBeGreaterThan(Number(bottomEl.style.zIndex));

  // Doble clic en el título ancla el Plan.
  fireEvent.doubleClick(within(plan).getByRole('heading', { name: /Plan/ }));
  await vi.waitFor(() => expect(layoutGuardado().panels?.plan?.floating).toBeUndefined());
  expect(layoutGuardado().floatingOrder).toEqual(['bottom']);
  expect(document.querySelector('#panel-plan.dock-floating')).toBeNull();
});

it('permite plegar la barra lateral y redimensionar el separador', async () => {
  stubApi();
  await loadApp();

  const separator = screen.getAllByRole('separator', { name: /Redimensionar panel/ })
    .find((el) => el.getAttribute('aria-valuenow') === '280')!;
  const before = Number(separator.getAttribute('aria-valuenow'));
  fireEvent.keyDown(separator, { key: 'ArrowRight' });
  expect(Number(separator.getAttribute('aria-valuenow'))).toBeGreaterThan(before);

  const activity = screen.getByRole('navigation', { name: 'Barra de actividad' });
  fireEvent.click(within(activity).getByRole('button', { name: 'Mostrar u ocultar barra lateral' }));
  expect(within(activity).getByRole('button', { name: 'Mostrar u ocultar barra lateral' })).toHaveAttribute('aria-expanded', 'false');
});

it('muestra el error de la API y ofrece reintentar', async () => {
  stubApi({ 'GET /api/health': problemResponse('API no disponible') });
  renderApp();
  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent('API no disponible');
  expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
});
