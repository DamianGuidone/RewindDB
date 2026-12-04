import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ConnectionPanel } from './ConnectionPanel.js';
import { defaultConnectionFields } from './schema.js';
import { defaultLabels } from './types.js';
import { validateConnection } from './validate.js';
import type { ConnectionValue, EngineOption } from './types.js';

const engines: EngineOption[] = [
  { id: 'postgresql', displayName: 'PostgreSQL' },
  { id: 'sqlite', displayName: 'SQLite' },
];

const value: ConnectionValue = {
  providerId: 'postgresql',
  server: 'localhost',
  database: 'db',
};

describe('ConnectionPanel', () => {
  it('renderiza motores y campos por defecto', () => {
    render(<ConnectionPanel engines={engines} value={value} onChange={vi.fn()} />);

    expect(screen.getByLabelText('Motor')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'PostgreSQL' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'SQLite' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Servidor/)).toHaveValue('localhost');
    expect(screen.getByLabelText(/Base de datos/)).toHaveValue('db');
    expect(screen.getByRole('button', { name: 'Aplicar' })).toBeInTheDocument();
  });

  it('notifica cambios controlados sin mutar el valor recibido', () => {
    const onChange = vi.fn();
    render(<ConnectionPanel engines={engines} value={value} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText(/Servidor/), { target: { value: 'srv' } });

    expect(onChange).toHaveBeenCalledWith({ ...value, server: 'srv' });
    expect(value.server).toBe('localhost');
  });

  it('valida antes de enviar y muestra errores accesibles', () => {
    const onSubmit = vi.fn();
    render(
      <ConnectionPanel
        engines={engines}
        value={{ ...value, server: '' }}
        onChange={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Servidor');
    expect(screen.getByLabelText(/Servidor/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('envía el valor cuando es válido', () => {
    const onSubmit = vi.fn();
    render(<ConnectionPanel engines={engines} value={value} onChange={vi.fn()} onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(onSubmit).toHaveBeenCalledWith(value);
  });

  it('respeta disabled y loading', () => {
    const { rerender } = render(
      <ConnectionPanel engines={engines} value={value} onChange={vi.fn()} disabled />,
    );
    expect(screen.getByLabelText(/Servidor/)).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Aplicar' })).toBeDisabled();

    rerender(<ConnectionPanel engines={engines} value={value} onChange={vi.fn()} loading />);
    expect(screen.getByRole('button', { name: 'Aplicando…' })).toBeDisabled();
    expect(screen.getByRole('form')).toHaveAttribute('aria-busy', 'true');
  });

  it('muestra errores externos del servidor', () => {
    render(
      <ConnectionPanel
        engines={engines}
        value={value}
        onChange={vi.fn()}
        errors={{ database: 'Base inexistente' }}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Base inexistente');
  });

  it('acepta otro esquema y otras etiquetas para reutilizarlo en otro proyecto', () => {
    render(
      <ConnectionPanel
        engines={[{ id: 'api', displayName: 'API REST' }]}
        value={{ providerId: 'api', server: '', database: '', project: 'demo' }}
        onChange={vi.fn()}
        fields={[{ key: 'project', label: 'Proyecto', required: true }]}
        title="Conexión a servicio"
        submitLabel="Conectar"
        labels={{ engine: 'Servicio', submit: 'Conectar' }}
      />,
    );

    expect(screen.getByText('Conexión a servicio')).toBeInTheDocument();
    expect(screen.getByLabelText('Servicio')).toBeInTheDocument();
    expect(screen.getByLabelText(/Proyecto/)).toHaveValue('demo');
    expect(screen.getByRole('button', { name: 'Conectar' })).toBeInTheDocument();
  });
});

describe('validateConnection', () => {
  it('detecta motor inválido, requeridos y números fuera de rango', () => {
    const errors = validateConnection(
      { providerId: 'desconocido', server: '', database: 'db', loginTimeoutSeconds: 0 },
      defaultConnectionFields,
      engines,
      defaultLabels,
    );

    expect(errors.providerId).toBe('Seleccione un motor válido.');
    expect(errors.server).toBe('El campo Servidor es obligatorio.');
    expect(errors.loginTimeoutSeconds).toBe(
      'El campo Timeout de login (s) debe ser un número válido.',
    );
    expect(errors.database).toBeUndefined();
  });
});
