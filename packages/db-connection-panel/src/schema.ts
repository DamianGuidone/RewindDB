import type { ConnectionField, ConnectionValue } from './types.js';

/** Esquema por defecto, derive de ConnectionDto pero sin conocer la API. */
export const defaultConnectionFields: readonly ConnectionField[] = [
  {
    key: 'server',
    label: 'Servidor',
    placeholder: 'localhost',
    required: true,
    autoComplete: 'off',
  },
  {
    key: 'database',
    label: 'Base de datos',
    placeholder: 'mi_base',
    required: true,
  },
  {
    key: 'userName',
    label: 'Usuario (opcional)',
    placeholder: 'usuario',
  },
  {
    key: 'loginTimeoutSeconds',
    label: 'Timeout de login (s)',
    kind: 'number',
    min: 1,
    placeholder: '5',
  },
  {
    key: 'queryTimeoutSeconds',
    label: 'Timeout de consulta (s)',
    kind: 'number',
    min: 1,
    placeholder: '600',
  },
];

export const emptyConnectionValue: ConnectionValue = {
  providerId: '',
  server: '',
  database: '',
};
