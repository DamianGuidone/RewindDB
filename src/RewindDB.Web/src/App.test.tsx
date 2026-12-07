import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import App from './App';
import { I18nProvider } from './i18n/I18nProvider';
import { problemResponse, stubApi } from './test/mockApi';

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

async function useLocalFolder() {
  const files = screen.getByRole('region', { name: 'Archivos locales' });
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
  const connection = screen.getByRole('region', { name: 'Conexión' });
  fireEvent.change(within(connection).getByLabelText('Perfil guardado'), { target: { value: 'local' } });
}

async function buildAndSelect() {
  const plan = screen.getByRole('region', { name: 'Plan' });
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
  return screen.getAllByRole('region', { name: 'Ejecución' })[0];
}

it('muestra un workbench con todos los paneles accesibles y sin pasos guiados', async () => {
  stubApi();
  await loadApp();

  expect(screen.getByRole('region', { name: 'Archivos locales' })).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Editor' })).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Historial' })).toBeInTheDocument();
  expect(screen.queryByRole('navigation', { name: 'Pasos del flujo' })).toBeNull();
  expect(screen.getByRole('form', { name: 'Conexión a base de datos' })).toBeInTheDocument();
});

it('lista la carpeta local y envia la seleccion al plan', async () => {
  stubApi();
  await loadApp();

  const files = screen.getByRole('region', { name: 'Archivos locales' });
  fireEvent.change(within(files).getByLabelText('Carpeta local'), { target: { value: 'C:\\scripts' } });
  fireEvent.click(within(files).getByRole('button', { name: 'Listar archivos' }));
  expect(await within(files).findByText('C:\\scripts\\a.sql')).toBeInTheDocument();

  await vi.waitFor(() =>
    expect(within(files).getByRole('button', { name: 'Usar selección' })).toBeEnabled());
  fireEvent.click(within(files).getByRole('button', { name: 'Usar selección' }));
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

  const history = screen.getByRole('region', { name: 'Historial' });
  expect(await within(history).findByRole('button', { name: 'Repetir' })).toBeInTheDocument();
});

it('inserta la sugerencia de IA como rollback y la guarda sin aplicarla', async () => {
  stubApi();
  await loadApp();
  await chooseProfile();
  await useLocalFolder();
  await buildAndSelect();

  const execution = executionPanel();
  fireEvent.click(within(execution).getByRole('button', { name: 'Sugerir rollback' }));
  expect(await within(execution).findByLabelText('Rollback sugerido')).toHaveValue('delete from t;');
  expect(callsTo('/api/apply').length).toBe(0);

  fireEvent.click(within(execution).getByRole('button', { name: 'Insertar en el editor' }));
  const editor = screen.getByRole('region', { name: 'Editor' });
  fireEvent.click(within(editor).getByRole('button', { name: 'Guardar rollback' }));
  await vi.waitFor(() => expect(callsTo('/api/scripts/rollback').length).toBe(1));
});

it('muestra el error cuando la carpeta esta fuera de las raices', async () => {
  stubApi({ 'GET /api/scripts/list': problemResponse('Ruta fuera de raiz', 400) });
  await loadApp();
  const files = screen.getByRole('region', { name: 'Archivos locales' });
  fireEvent.change(within(files).getByLabelText('Carpeta local'), { target: { value: 'C:\\otra' } });
  fireEvent.click(within(files).getByRole('button', { name: 'Listar archivos' }));
  expect(await within(files).findByRole('alert')).toHaveTextContent('Ruta fuera de raiz');
});

it('abre el manual integrado y documenta seguridad y reversibilidad', async () => {
  stubApi();
  await loadApp();

  fireEvent.click(screen.getAllByRole('button', { name: 'Manual de usuario' })[0]);
  const manual = await screen.findByRole('dialog', { name: 'Guía rápida de RewindDB' });
  expect(within(manual).getByRole('tab', { name: 'Seguridad por diseño' })).toHaveAttribute('aria-selected', 'true');
  expect(within(manual).getByText(/Las rutas se validan en el servidor/)).toBeInTheDocument();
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
  expect(screen.getByRole('region', { name: 'Local files' })).toBeInTheDocument();
});

it('permite plegar la barra lateral y redimensionar el separador', async () => {
  stubApi();
  await loadApp();

  const separator = screen.getByRole('separator', { name: 'Mostrar u ocultar barra lateral' });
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
