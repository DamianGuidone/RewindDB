import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { ConnectionPanel } from './ConnectionPanel.js';
import { emptyConnectionValue } from './schema.js';
import type { ConnectionValue, EngineOption } from './types.js';

const engines: EngineOption[] = [
  { id: 'postgresql', displayName: 'PostgreSQL', supportsTransactionalDdl: true },
  { id: 'sqlite', displayName: 'SQLite', supportsTransactionalDdl: true },
  { id: 'mysql', displayName: 'MySQL', supportsTransactionalDdl: false },
];

const value: ConnectionValue = {
  providerId: 'postgresql',
  server: 'localhost',
  database: 'rewinddb',
};

const meta = {
  title: 'Componentes/ConnectionPanel',
  component: ConnectionPanel,
  args: { engines, value, onChange: () => undefined },
  parameters: { layout: 'centered' },
} satisfies Meta<typeof ConnectionPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Editable: Story = {
  render: (args) => {
    const [current, setCurrent] = useState<ConnectionValue>(args.value);
    const [submitted, setSubmitted] = useState<ConnectionValue | null>(null);

    return (
      <div style={{ display: 'grid', gap: '1rem', width: 360 }}>
        <ConnectionPanel {...args} value={current} onChange={setCurrent} onSubmit={setSubmitted} />
        {submitted ? <pre>{JSON.stringify(submitted, null, 2)}</pre> : null}
      </div>
    );
  },
};

export const Cargando: Story = { args: { loading: true } };

export const Deshabilitado: Story = { args: { disabled: true } };

export const ConErrores: Story = {
  args: {
    value: { ...value, server: '' },
    errors: { database: 'La base no existe en el servidor' },
  },
};

export const SinMotores: Story = { args: { engines: [], value: emptyConnectionValue } };

/** Demuestra el uso en otro proyecto con un esquema y etiquetas propias. */
export const OtroProyecto: Story = {
  args: {
    engines: [{ id: 'api', displayName: 'API REST' }],
    value: { providerId: 'api', server: '', database: '', proyecto: 'facturacion' },
    fields: [
      { key: 'proyecto', label: 'Proyecto', required: true },
      {
        key: 'ambiente',
        label: 'Ambiente',
        kind: 'select',
        options: [
          { value: 'dev', label: 'Desarrollo' },
          { value: 'prod', label: 'Producción' },
        ],
      },
      { key: 'retries', label: 'Reintentos', kind: 'number', min: 0 },
    ],
    title: 'Conexión a servicio',
    submitLabel: 'Conectar',
    labels: { engine: 'Servicio', submit: 'Conectar' },
  },
};
