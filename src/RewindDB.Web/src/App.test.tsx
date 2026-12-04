import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import App from './App';

const jsonResponse = (body: unknown) =>
  ({ ok: true, status: 200, json: async () => body }) as unknown as Response;

const problemResponse = (detail: string) =>
  ({
    ok: false,
    status: 503,
    statusText: 'Service Unavailable',
    json: async () => ({ detail }),
  }) as unknown as Response;

afterEach(() => {
  vi.unstubAllGlobals();
});

it('muestra el catálogo devuelto por la API', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL | Request) => {
      switch (String(input)) {
        case '/api/health':
          return jsonResponse({ status: 'ok', engines: 9, sources: 6 });
        case '/api/engines':
          return jsonResponse([
            {
              id: 'postgresql',
              displayName: 'PostgreSQL',
              supportsTransactionalDdl: true,
              supportsSavepoints: true,
              statementTerminator: ';',
              notes: 'Motor de prueba',
            },
          ]);
        case '/api/sources':
          return jsonResponse([{ id: 'github', displayName: 'GitHub' }]);
        default:
          throw new Error(`URL inesperada: ${String(input)}`);
      }
    }),
  );

  render(<App />);

  expect((await screen.findAllByText(/PostgreSQL/)).length).toBeGreaterThan(0);
  expect(screen.getByText(/GitHub/)).toBeInTheDocument();
  expect(screen.getByText(/9 motores/)).toBeInTheDocument();
  expect(screen.getByRole('form', { name: 'Conexión a base de datos' })).toBeInTheDocument();
  expect(screen.getByLabelText(/Servidor/)).toBeInTheDocument();
});

it('muestra el error de la API y ofrece reintentar', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => problemResponse('API no disponible')));

  render(<App />);

  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent('API no disponible');
  expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
});
