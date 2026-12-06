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
