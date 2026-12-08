import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { ConnectionInput } from '../api/client';
import { stubApi } from '../test/mockApi';
import { TrialPanel } from './TrialPanel';

const connection: ConnectionInput = {
  providerId: 'postgresql',
  server: 'localhost',
  database: 'db',
  userName: null,
  loginTimeoutSeconds: 5,
  queryTimeoutSeconds: 600,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

it('envia heartbeat mientras la pestaña es visible y no cuando esta oculta', async () => {
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  stubApi();

  render(
    <TrialPanel
      connection={connection}
      script="select 1;"
      providerId="postgresql"
      heartbeatMs={50}
    />,
  );

  fireEvent.click(screen.getByRole('button', { name: 'Probar (abrir transacción)' }));
  expect(await screen.findByText(/Prueba abierta:/)).toBeInTheDocument();

  const heartbeats = () => vi.mocked(globalThis.fetch).mock.calls
    .filter(([input]) => String(input) === '/api/trials/trial-1/heartbeat').length;

  await sleep(180);
  expect(heartbeats()).toBeGreaterThan(0);

  visibility.mockReturnValue('hidden');
  const before = heartbeats();
  await sleep(180);
  expect(heartbeats()).toBe(before);
}, 10_000);

it('muestra sentencias y cierra la prueba al confirmar', async () => {
  stubApi();
  render(<TrialPanel connection={connection} script="select 1;" providerId="postgresql" />);

  fireEvent.click(screen.getByRole('button', { name: 'Probar (abrir transacción)' }));
  expect(await screen.findByText(/Prueba abierta:/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Ejecutar sentencias' }));
  expect(await screen.findByText('select 1')).toBeInTheDocument();
  expect(screen.getAllByText('1').length).toBeGreaterThan(0);

  fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
  expect(await screen.findByText('Prueba confirmada.')).toBeInTheDocument();
  expect(screen.getByText('No hay una prueba abierta.')).toBeInTheDocument();
});

it('muestra la cuenta regresiva, historial con repetir y exporta CSV', async () => {
  stubApi();
  render(<TrialPanel connection={connection} script="select 1;" providerId="postgresql" />);

  fireEvent.click(screen.getByRole('button', { name: 'Probar (abrir transacción)' }));
  expect(await screen.findByText(/Expira en/)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Ejecutar sentencias' }));
  expect(await screen.findByText('select 1;')).toBeInTheDocument();
  expect(screen.getByText('Historial de esta sesión')).toBeInTheDocument();

  const executions = () => vi.mocked(globalThis.fetch).mock.calls
    .filter(([input]) => String(input).includes('/execute')).length;
  const before = executions();
  fireEvent.click(screen.getByRole('button', { name: 'Repetir' }));
  await vi.waitFor(() => expect(executions()).toBe(before + 1));

  let captured: Blob | null = null;
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob: Blob | MediaSource) => {
    captured = blob as Blob;
    return 'blob:trial';
  });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  const exportButton = screen.getByRole('button', { name: 'Exportar resultados' });
  await vi.waitFor(() => expect(exportButton).toBeEnabled());
  fireEvent.click(exportButton);
  expect(captured).not.toBeNull();
  expect((captured as unknown as Blob).type).toContain('text/csv');
  expect((captured as unknown as Blob).size).toBeGreaterThan(0);
}, 10_000);

it('muestra la grilla con columnas y el plan sin ejecutar de más', async () => {
  stubApi();
  render(<TrialPanel connection={connection} script="select 1;" providerId="postgresql" />);

  fireEvent.click(screen.getByRole('button', { name: 'Probar (abrir transacción)' }));
  expect(await screen.findByText(/Prueba abierta:/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Ejecutar sentencias' }));

  expect(await screen.findByRole('columnheader', { name: 'nombre' })).toBeInTheDocument();
  expect(screen.getByText('NULL')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Ver plan' }));
  expect(await screen.findByText(/Seq Scan · ventas/)).toBeInTheDocument();
  expect(screen.getByText('Result')).toBeInTheDocument();
});

it('depura por pasos: continúa hasta el breakpoint y detiene descartando', async () => {
  stubApi();
  render(
    <TrialPanel
      connection={connection}
      script={'select 1;\nselect 2;'}
      providerId="postgresql"
    />,
  );

  fireEvent.click(screen.getByRole('button', { name: 'Breakpoint en la sentencia 2' }));
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar depuración' }));
  expect(await screen.findByText(/Prueba abierta:/)).toBeInTheDocument();

  const executions = () => vi.mocked(globalThis.fetch).mock.calls
    .filter(([input]) => String(input).includes('/execute')).length;

  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
  expect(await screen.findByText(/Sentencia actual: 2 de 2/)).toBeInTheDocument();
  expect(executions()).toBe(1);

  fireEvent.click(screen.getByRole('button', { name: 'Paso' }));
  await vi.waitFor(() => expect(executions()).toBe(2));
  expect(await screen.findByText(/Depuración finalizada/)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Detener y descartar' }));
  expect(await screen.findByText('No hay una prueba abierta.')).toBeInTheDocument();
}, 10_000);
