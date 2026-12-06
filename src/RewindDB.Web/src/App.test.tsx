import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import App from './App';
import { problemResponse, stubApi } from './test/mockApi';

afterEach(() => {
  vi.unstubAllGlobals();
});

async function loadApp() {
  render(<App />);
  expect(await screen.findByText('ok', { selector: 'strong' })).toBeInTheDocument();
  // Perfil + proyecto dejan la conexión y las carpetas listas para ejecutar.
  fireEvent.click(screen.getByRole('button', { name: '3. Conexión' }));
  fireEvent.change(await screen.findByLabelText('Perfil guardado'), { target: { value: 'local' } });
  fireEvent.change(screen.getByLabelText('Proyecto guardado'), { target: { value: 'proyecto' } });
}

async function selectScript() {
  fireEvent.click(screen.getByRole('button', { name: '2. Plan' }));
  fireEvent.click(screen.getByRole('button', { name: 'Calcular plan' }));
  fireEvent.click(await screen.findByRole('button', { name: 'C:\\scripts\\a.sql' }));
  fireEvent.click(screen.getByRole('button', { name: '4. Editor' }));
  await vi.waitFor(() =>
    expect(screen.getByLabelText('Contenido del script')).toHaveValue('select 1;'));
}

it('muestra el catalogo, los pasos y el panel de conexion', async () => {
  stubApi();
  await loadApp();

  fireEvent.click(screen.getByRole('button', { name: '3. Conexión' }));
  expect(await screen.findByText(/PostgreSQL/)).toBeInTheDocument();
  expect(screen.getByRole('form', { name: 'Conexión a base de datos' })).toBeInTheDocument();
  expect(screen.getByLabelText(/Servidor/)).toBeInTheDocument();
  expect(screen.getByRole('navigation', { name: 'Pasos del flujo' })).toBeInTheDocument();
});

it('materializa desde el origen, calcula el plan y aplica con confirmacion', async () => {
  stubApi();
  await loadApp();

  fireEvent.click(screen.getByRole('button', { name: '1. Origen' }));
  fireEvent.click(screen.getByRole('button', { name: 'Buscar cambios' }));
  expect(await screen.findByText(/Cambio 1/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('radio', { name: /Cambio 1/ }));
  fireEvent.change(screen.getByLabelText(/Carpeta de salida/), { target: { value: 'C:\\salida' } });
  fireEvent.click(screen.getByRole('button', { name: 'Materializar' }));
  expect(await screen.findByText(/Materializados 1 scripts/)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: '2. Plan' }));
  fireEvent.click(screen.getByRole('button', { name: 'Calcular plan' }));
  expect(await screen.findByText(/1 scripts en orden/)).toBeInTheDocument();

  await selectScript();
  expect(screen.getByLabelText('Contenido del script')).toHaveValue('select 1;');

  fireEvent.click(screen.getByRole('button', { name: '5. Ejecución' }));
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar plan…' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar apply' }));
  expect((await screen.findAllByText('Aplicado correctamente')).length).toBeGreaterThan(0);
});

it('muestra la sugerencia de IA sin aplicarla', async () => {
  stubApi();
  await loadApp();
  await selectScript();

  fireEvent.click(screen.getByRole('button', { name: '5. Ejecución' }));
  fireEvent.click(screen.getByRole('button', { name: 'Sugerir rollback' }));
  expect(await screen.findByLabelText('Rollback sugerido')).toHaveValue('delete from t;');

  const applied = vi.mocked(globalThis.fetch).mock.calls
    .some(([input]) => String(input) === '/api/apply');
  expect(applied).toBe(false);

  fireEvent.click(screen.getByRole('button', { name: 'Insertar en el editor' }));
  expect(await screen.findByLabelText('Contenido del script')).toHaveValue('delete from t;');
});

it('cierra el modo prueba cuando la API responde 404 por expiracion', async () => {
  stubApi({ 'POST /api/trials/execute': problemResponse('Prueba no encontrada', 404) });
  await loadApp();
  await selectScript();

  fireEvent.click(screen.getByRole('button', { name: '6. Prueba' }));
  fireEvent.click(screen.getByRole('button', { name: 'Probar (abrir transacción)' }));
  expect(await screen.findByText(/Prueba abierta:/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Ejecutar sentencias' }));
  expect(await screen.findByText(/expiró por inactividad/)).toBeInTheDocument();
  expect(screen.getByText('No hay una prueba abierta.')).toBeInTheDocument();
});

it('muestra el error de la API y ofrece reintentar', async () => {
  stubApi({ 'GET /api/health': problemResponse('API no disponible') });
  render(<App />);

  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent('API no disponible');
  expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
});
