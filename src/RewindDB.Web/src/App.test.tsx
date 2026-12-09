import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import App from './App';
import { I18nProvider } from './i18n/I18nProvider';
import { jsonResponse, problemResponse, stubApi } from './test/mockApi';

// UC-45c: flexlayout no pinta contenidos en jsdom (mide geometría real con
// ResizeObserver y rects 0). Se reemplaza sólo el componente Layout por un
// doble mínimo que recorre el modelo real y pinta la pestaña seleccionada de
// cada tabset vía la factory real; Model/Actions y los contenidos son reales.
vi.mock('flexlayout-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('flexlayout-react')>();
  const React = await import('react');

  function StubLayout(props: {
    model: { toJson: () => never };
    factory: (node: never) => React.ReactNode;
  }) {
    const [selectedByTabSet, setSelectedByTabSet] = React.useState<Record<string, string>>({});
    // La selección programática (focusPanel vía Actions.selectTab) llega por
    // el modelo sin cambiar su instancia: si el `selected` del JSON cambió
    // respecto del render anterior, manda el modelo sobre la selección local.
    const [prevJsonSelected, setPrevJsonSelected] = React.useState<Record<string, string>>({});
    const jsonForSelection = props.model.toJson() as unknown as {
      layout: { children?: Array<{ type?: string; id?: string; selected?: number; children?: Array<{ id?: string }> }> };
    };
    const nextJsonSelected: Record<string, string> = {};
    const collectSelected = (node: { type?: string; id?: string; selected?: number; children?: Array<{ id?: string }> }): void => {
      if (node.type === 'tabset' && node.id) {
        nextJsonSelected[node.id] = node.children?.[node.selected ?? 0]?.id ?? '';
        return;
      }
      for (const child of node.children ?? []) {
        collectSelected(child as never);
      }
    };
    collectSelected(jsonForSelection.layout as never);
    const selectionChanged = Object.keys(nextJsonSelected).some(
      (tabSetId) => prevJsonSelected[tabSetId] !== nextJsonSelected[tabSetId],
    );
    if (selectionChanged) {
      setPrevJsonSelected(nextJsonSelected);
      setSelectedByTabSet({});
    }
    const json = props.model.toJson() as unknown as {
      layout: never;
      subLayouts?: Record<string, { layout: never }>;
    };

    const renderTabSet = (tabSet: {
      id?: string;
      selected?: number;
      children?: Array<{ id?: string; name?: string }>;
    }) => {
      const tabs = tabSet.children ?? [];
      const selectedId = selectedByTabSet[tabSet.id ?? '']
        ?? tabs[tabSet.selected ?? 0]?.id;
      return React.createElement(
        'div',
        { key: tabSet.id ?? tabs.map((tab) => tab.id).join(','), className: 'stub-tabset' },
        React.createElement(
          'div',
          { role: 'tablist' },
          tabs.map((tab) => React.createElement(
            'button',
            {
              key: tab.id,
              type: 'button',
              role: 'tab',
              'aria-selected': selectedId === tab.id,
              onClick: () => setSelectedByTabSet((current) => ({ ...current, [tabSet.id ?? '']: tab.id ?? '' })),
            },
            tab.name ?? tab.id,
          )),
        ),
        selectedId ? props.factory({ getComponent: () => selectedId } as never) : null,
      );
    };

    const renderRow = (row: { children?: Array<never> }): React.ReactNode => (
      React.createElement(
        'div',
        { className: 'stub-row' },
        (row.children ?? []).map((child: never, index: number) => {
          const node = child as unknown as { type?: string; id?: string; children?: never[] };
          return node.type === 'tabset'
            ? renderTabSet(node as never)
            : React.createElement(
              'div',
              { key: `row-${index}` },
              renderRow(node as never),
            );
        }),
      )
    );

    return React.createElement(
      'div',
      { className: 'flexlayout__layout' },
      renderRow(json.layout),
      ...Object.values(json.subLayouts ?? {}).map((sub, index) => (
        React.createElement('div', { key: `float-${index}`, className: 'stub-float' }, renderRow(sub.layout))
      )),
    );
  }

  return { ...actual, Layout: StubLayout };
});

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
  if (label === 'Trabajo') {
    fireEvent.click(screen.getByRole('button', { name: 'Trabajo' }));
    return;
  }
  fireEvent.click(screen.getByRole('tab', { name: label }));
}

async function useLocalFolder() {
  await showSideView('Archivos locales');
  const files = screen.getByRole('tabpanel', { name: 'Archivos locales' });
  fireEvent.change(within(files).getByLabelText('Carpeta local'), { target: { value: 'C:\\scripts' } });
  fireEvent.click(await within(files).findByRole('button', { name: 'Listar archivos' }));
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

// UC-48: la gestión de conexiones/perfiles vive en un diálogo aparte.
async function openConnectionManager() {
  fireEvent.click(screen.getByRole('button', { name: 'Gestionar conexiones…' }));
  return screen.getByRole('dialog', { name: 'Gestionar conexiones y perfiles' });
}

async function chooseProfile() {
  await showSideView('Conexión');
  const connection = screen.getByRole('tabpanel', { name: 'Conexión' });
  fireEvent.change(within(connection).getByLabelText('Perfil guardado'), { target: { value: 'local' } });
}

async function buildAndSelect() {
  await showSideView('Trabajo');
  const plan = screen.getByRole('tabpanel', { name: 'Trabajo' });
  fireEvent.click(within(plan).getByRole('button', { name: 'Cargar archivos' }));
  fireEvent.click(await within(plan).findByRole('button', { name: 'a.sql' }));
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

/** UC-45c: abre la pestaña Preview (menú Ejecutar) si no está en el árbol. */
async function openRightMiddle() {
  if (!screen.queryByRole('tabpanel', { name: 'Vista previa e IA' })) {
    const menubar = screen.getByRole('menubar');
    fireEvent.click(menubar.querySelectorAll('.menu-bar-button')[3]);
    const menu = screen.getByRole('menu', { name: 'Ejecutar' });
    const item = within(menu).getAllByRole('menuitemcheckbox')
      .find((el) => el.textContent?.includes('Analizar impacto'));
    expect(item).toBeDefined();
    fireEvent.click(item!);
  }
  await vi.waitFor(() =>
    expect(screen.getByRole('tabpanel', { name: 'Vista previa e IA' })).toBeInTheDocument());
}

function previewZone(): HTMLElement {
  return screen.getByRole('tabpanel', { name: 'Vista previa e IA' });
}

it('muestra un shell por tabs sin pasos guiados', async () => {
  stubApi();
  await loadApp();

  expect(screen.getByRole('tabpanel', { name: 'Archivos locales' })).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Editor' })).toBeInTheDocument();
  expect(screen.queryByRole('navigation', { name: 'Pasos del flujo' })).toBeNull();

  await showSideView('Conexión');
  const manager = await openConnectionManager();
  expect(within(manager).getByRole('form', { name: 'Conexión a base de datos' })).toBeInTheDocument();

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
  fireEvent.click(await within(files).findByRole('button', { name: 'Listar archivos' }));
  expect(await within(files).findByText('C:\\scripts\\a.sql')).toBeInTheDocument();

  await vi.waitFor(() =>
    expect(within(files).getByRole('button', { name: 'Usar selección' })).toBeEnabled());
  fireEvent.click(within(files).getByRole('button', { name: 'Usar selección' }));
  await showSideView('Trabajo');
  await vi.waitFor(() =>
    expect(screen.getByRole('textbox', { name: 'Carpeta de scripts' })).toHaveValue('C:\\scripts'));
  await vi.waitFor(() =>
    expect(screen.getByRole('button', { name: 'Cargar archivos' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Cargar archivos' }));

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
  fireEvent.click(screen.getByRole('tab', { name: /Sugerencia de rollback/ }));
  const zone = screen.getByRole('tabpanel', { name: 'Sugerencia de rollback (IA)' });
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
  const manager = await openConnectionManager();
  expect(within(manager).getByLabelText('Motor')).toHaveValue('sqlite');
});

it('alterna tabs inferiores sin perder la consola de pruebas', async () => {
  stubApi();
  await loadApp();

  fireEvent.click(screen.getByRole('button', { name: 'Mostrar u ocultar: Prueba' }));
  const zone = await screen.findByRole('tabpanel', { name: 'Prueba' });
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

  const zone = await screen.findByRole('tabpanel', { name: 'Prueba' });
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

  const manager = await openConnectionManager();
  fireEvent.change(within(manager).getByLabelText('Guardar perfil como'), { target: { value: 'nuevo' } });
  fireEvent.click(within(manager).getByRole('button', { name: 'Guardar perfil' }));

  expect(await within(manager).findByText('Perfil guardado.')).toBeInTheDocument();
  expect(within(manager).getByRole('button', { name: 'Usar nuevo' })).toBeInTheDocument();
  expect(callsTo('/api/profiles', 'POST').length).toBe(1);
  expect(String(callsTo('/api/profiles', 'POST')[0][1]?.body)).not.toMatch(/"password"\s*:/i);
});

it('crea un proyecto y lo usa precargando las carpetas', async () => {
  stubApi();
  await loadApp();
  await showSideView('Conexión');

  const manager = await openConnectionManager();
  fireEvent.change(within(manager).getByLabelText('Nombre del proyecto'), { target: { value: 'nuevo-proyecto' } });
  fireEvent.change(within(manager).getByLabelText('Perfil de conexión'), { target: { value: 'local' } });
  fireEvent.change(within(manager).getByLabelText('Carpeta de scripts'), { target: { value: 'C:\\scripts' } });
  fireEvent.click(within(manager).getByRole('button', { name: 'Guardar proyecto' }));

  expect(await within(manager).findByText('Proyecto guardado.')).toBeInTheDocument();
  expect(callsTo('/api/projects', 'POST').length).toBe(1);

  fireEvent.click(within(manager).getByRole('button', { name: 'Usar nuevo-proyecto' }));
  await showSideView('Trabajo');
  const plan = screen.getByRole('tabpanel', { name: 'Trabajo' });
  await vi.waitFor(() =>
    expect(within(plan).getByLabelText('Carpeta de scripts')).toHaveValue('C:\\scripts'));
});

it('elimina un perfil guardado y actualiza la lista', async () => {
  stubApi();
  await loadApp();
  await showSideView('Conexión');

  const manager = await openConnectionManager();
  fireEvent.click(within(manager).getByRole('button', { name: 'Eliminar local' }));

  expect(await within(manager).findByText('Perfil eliminado.')).toBeInTheDocument();
  expect(callsTo('/api/profiles/local', 'DELETE').length).toBe(1);
  await vi.waitFor(() =>
    expect(within(manager).queryByRole('button', { name: 'Eliminar local' })).toBeNull());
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

  const manager = await openConnectionManager();
  fireEvent.click(within(manager).getByRole('button', { name: 'Probar conexión' }));

  expect(await within(manager).findByText(/SQLite OK/)).toBeInTheDocument();
  expect(within(manager).getByText(/DDL reversible \(transaccional\)/)).toBeInTheDocument();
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
  await showSideView('Trabajo');

  const plan = screen.getByRole('tabpanel', { name: 'Trabajo' });
  fireEvent.click(within(plan).getByRole('button', { name: 'Explorar: Carpeta de scripts' }));
  fireEvent.click(await within(plan).findByRole('button', { name: 'scripts' }));
  await vi.waitFor(() =>
    expect(within(plan).getByLabelText('Carpeta de scripts')).toHaveValue('C:\\scripts'));

  fireEvent.click(within(plan).getByRole('button', { name: 'Cargar archivos' }));
  expect(await within(plan).findByText(/1 archivos · 1 marcados · 1 con rollback · 0 sin rollback/)).toBeInTheDocument();

  fireEvent.click(within(plan).getByRole('button', { name: 'Ninguno' }));
  expect(screen.getByRole('contentinfo')).toHaveTextContent('0 de 1 seleccionados');
  fireEvent.click(within(plan).getByRole('button', { name: 'Invertir selección' }));
  expect(screen.getByRole('contentinfo')).toHaveTextContent('1 de 1 seleccionados');

  fireEvent.click(await within(plan).findByRole('button', { name: 'a.sql' }));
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
  fireEvent.click(screen.getByRole('tab', { name: /Sugerencia de rollback/ }));
  const zone = screen.getByRole('tabpanel', { name: 'Sugerencia de rollback (IA)' });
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

  const plan = screen.getByRole('tabpanel', { name: 'Trabajo' });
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

  const plan = screen.getByRole('tabpanel', { name: 'Trabajo' });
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

  const plan = screen.getByRole('tabpanel', { name: 'Trabajo' });
  const handle = within(plan).getByRole('button', { name: 'Arrastrar para reordenar: C:\\scripts\\a.sql' });
  fireEvent.pointerDown(handle, { clientY: 0 });
  fireEvent.pointerMove(window, { clientY: 9999 });
  fireEvent.pointerUp(window);

  await vi.waitFor(() =>
    expect(JSON.parse(localStorage.getItem('rewinddb.planOrder') ?? '[]'))
      .toEqual(['C:\\scripts\\b.sql', 'C:\\scripts\\a.sql']));
});

function layoutGuardado() {
  const parsed = JSON.parse(localStorage.getItem('rewinddb.layout.v2') ?? '{}') as {
    hiddenTabs?: string[];
    taskBar?: string[];
    model?: { layout?: unknown; subLayouts?: Record<string, { layout?: unknown }> };
  };
  const present: string[] = [];
  const walk = (node: unknown): void => {
    if (!node || typeof node !== 'object') return;
    const current = node as { type?: string; id?: string; children?: unknown[] };
    if (current.type === 'tab' && current.id) present.push(current.id);
    for (const child of current.children ?? []) walk(child);
  };
  walk(parsed.model?.layout);
  for (const sub of Object.values(parsed.model?.subLayouts ?? {})) walk(sub.layout);
  return {
    hiddenTabs: parsed.hiddenTabs ?? [],
    taskBar: parsed.taskBar ?? [],
    present,
    model: parsed.model,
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

it('cerrar el Plan desde la barra de tareas persiste en v2 y reabrir lo restaura', async () => {
  stubApi();
  await loadApp();

  fireEvent.click(screen.getByRole('button', { name: 'Mostrar u ocultar: Trabajo' }));
  await vi.waitFor(() => expect(layoutGuardado().hiddenTabs).toContain('plan'));
  expect(screen.queryByRole('tabpanel', { name: 'Trabajo' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Mostrar u ocultar: Trabajo' }));
  await vi.waitFor(() => expect(layoutGuardado().present).toContain('plan'));
  expect(screen.getByRole('tabpanel', { name: 'Trabajo' })).toBeInTheDocument();
});

it('UC-50: Ayuda → Acerca de RewindDB abre el diálogo con copyright y licencia MIT', async () => {
  stubApi();
  await loadApp();

  const menubar = screen.getByRole('menubar');
  fireEvent.click(menubar.querySelectorAll('.menu-bar-button')[5]);
  const menu = screen.getByRole('menu', { name: 'Ayuda' });
  clickEnMenu(menu, 'Acerca de RewindDB');

  expect(screen.getByRole('dialog', { name: 'Acerca de RewindDB' })).toBeInTheDocument();
  expect(screen.getByText('Copyright (c) 2026 Damián Guidone')).toBeInTheDocument();
  expect(screen.getByText(/Licencia MIT/)).toBeInTheDocument();
});

it('la pestaña activa se recuerda al recargar la app', async () => {
  stubApi();
  await loadApp();

  fireEvent.click(screen.getByRole('button', { name: 'Historial' }));
  await vi.waitFor(() =>
    expect(screen.getByRole('tabpanel', { name: 'Historial' })).toBeInTheDocument());

  cleanup();
  await loadApp();
  expect(screen.getByRole('tabpanel', { name: 'Historial' })).toBeInTheDocument();
  expect(screen.getByRole('tab', { name: 'Historial' })).toHaveAttribute('aria-selected', 'true');
});

it('las pestañas medio nacen cerradas y el Detalle se abre desde Ver persistiendo', async () => {
  stubApi();
  await loadApp();

  expect(layoutGuardado().hiddenTabs).toEqual(
    expect.arrayContaining(['detail', 'preview', 'ai', 'trial']),
  );
  expect(screen.queryByRole('tabpanel', { name: 'Detalle del script' })).toBeNull();

  clickEnMenu(abrirMenuVer(), 'Detalle del script');
  expect(await screen.findByRole('tabpanel', { name: 'Detalle del script' })).toBeInTheDocument();
  await vi.waitFor(() => expect(layoutGuardado().hiddenTabs).not.toContain('detail'));
});

it('el check de Ver refleja la pestaña cerrada y el ítem la reabre', async () => {
  stubApi();
  await loadApp();

  fireEvent.click(screen.getByRole('button', { name: 'Mostrar u ocultar: Historial' }));
  await vi.waitFor(() => expect(layoutGuardado().hiddenTabs).toContain('history'));

  let menu = abrirMenuVer();
  const item = within(menu).getAllByRole('menuitemcheckbox')
    .find((el) => el.textContent?.includes('Historial'));
  expect(item).toHaveAttribute('aria-checked', 'false');

  fireEvent.click(item!);
  await vi.waitFor(() => expect(layoutGuardado().present).toContain('history'));
  menu = abrirMenuVer();
  const reopened = within(menu).getAllByRole('menuitemcheckbox')
    .find((el) => el.textContent?.includes('Historial'));
  expect(reopened).toHaveAttribute('aria-checked', 'true');
});

it('cerrar todas las pestañas del explorador elimina su tabset y reabrir lo recrea', async () => {
  stubApi();
  await loadApp();

  for (const label of ['Archivos locales', 'Orígenes remotos', 'Snippets', 'Conexión', 'Historial']) {
    fireEvent.click(screen.getByRole('button', { name: `Mostrar u ocultar: ${label}` }));
  }
  await vi.waitFor(() =>
    expect(JSON.stringify(layoutGuardado().model ?? {})).not.toContain('"dock-left"'));

  fireEvent.click(screen.getByRole('button', { name: 'Mostrar u ocultar: Archivos locales' }));
  await vi.waitFor(() =>
    expect(screen.getByRole('tabpanel', { name: 'Archivos locales' })).toBeInTheDocument());
});

it('aplica el preset Escritura desde el menú Ver y persiste en v2', async () => {
  stubApi();
  await loadApp();

  clickEnMenu(abrirMenuVer(), 'Preset de layout: Escritura');

  await vi.waitFor(() => {
    const layout = layoutGuardado();
    expect(layout.hiddenTabs).toContain('plan');
    expect(layout.hiddenTabs).toContain('execution');
    expect(layout.present).toContain('detail');
    expect(layout.present).toContain('editor');
  });
  expect(screen.queryByRole('tabpanel', { name: 'Trabajo' })).toBeNull();
});

it('restablecer layout pide confirmación: cancelar conserva y aceptar vuelve a defaults', async () => {
  stubApi();
  await loadApp();

  clickEnMenu(abrirMenuVer(), 'Preset de layout: Ejecución');
  await vi.waitFor(() => expect(layoutGuardado().present).toContain('trial'));

  vi.stubGlobal('confirm', vi.fn(() => false));
  clickEnMenu(abrirMenuVer(), 'Restablecer layout');
  expect(layoutGuardado().present).toContain('trial');

  vi.stubGlobal('confirm', vi.fn(() => true));
  clickEnMenu(abrirMenuVer(), 'Restablecer layout');
  await vi.waitFor(() => {
    expect(layoutGuardado().present).toContain('plan');
    expect(layoutGuardado().hiddenTabs).toContain('trial');
  });
});

it('el botón de actividad alterna Archivos y persiste', async () => {
  stubApi();
  await loadApp();

  const toggle = screen.getByRole('button', { name: 'Mostrar u ocultar barra lateral' });
  fireEvent.click(toggle);
  await vi.waitFor(() => expect(layoutGuardado().hiddenTabs).toContain('files'));
  expect(screen.queryByRole('tabpanel', { name: 'Archivos locales' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Mostrar u ocultar barra lateral' }));
  await vi.waitFor(() =>
    expect(screen.getByRole('tabpanel', { name: 'Archivos locales' })).toBeInTheDocument());
});

it('muestra el error de la API y ofrece reintentar', async () => {
  stubApi({ 'GET /api/health': problemResponse('API no disponible') });
  renderApp();
  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent('API no disponible');
  expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
});
