/** Tipos estructurales: el paquete no depende de RewindDB ni de su dominio. */

export type FieldKind = 'text' | 'number' | 'select';

export interface EngineOption {
  id: string;
  displayName: string;
  supportsTransactionalDdl?: boolean;
  statementTerminator?: string;
  notes?: string;
}

export interface ConnectionValue {
  providerId: string;
  server: string;
  database: string;
  userName?: string;
  loginTimeoutSeconds?: number;
  queryTimeoutSeconds?: number;
  /** Otros proyectos pueden añadir campos sin cambiar el componente. */
  [key: string]: string | number | undefined;
}

export interface ConnectionFieldOption {
  value: string;
  label: string;
}

export interface ConnectionField {
  /** Clave del valor a editar (puede ser propia de otro proyecto). */
  key: string;
  label: string;
  kind?: FieldKind;
  placeholder?: string;
  required?: boolean;
  options?: readonly ConnectionFieldOption[];
  min?: number;
  max?: number;
  helpText?: string;
  autoComplete?: string;
}

export interface PanelLabels {
  title: string;
  engine: string;
  submit: string;
  loading: string;
  noEngines: string;
  required: string;
  invalidNumber: string;
  unknownEngine: string;
}

export const defaultLabels: PanelLabels = {
  title: 'Conexión a base de datos',
  engine: 'Motor',
  submit: 'Aplicar',
  loading: 'Aplicando…',
  noEngines: 'No hay motores disponibles.',
  required: 'El campo {field} es obligatorio.',
  invalidNumber: 'El campo {field} debe ser un número válido.',
  unknownEngine: 'Seleccione un motor válido.',
};

export interface ConnectionPanelProps {
  engines: readonly EngineOption[];
  value: ConnectionValue;
  onChange: (value: ConnectionValue) => void;
  onSubmit?: (value: ConnectionValue) => void;
  /** Errores externos (por ejemplo, respuesta de validación del servidor). */
  errors?: Readonly<Record<string, string>>;
  disabled?: boolean;
  loading?: boolean;
  /** Esquema de campos; por defecto servidor/base/usuario/timeouts. */
  fields?: readonly ConnectionField[];
  submitLabel?: string;
  title?: string;
  className?: string;
  id?: string;
  /** Traducciones: el paquete trae español por defecto. */
  labels?: Partial<PanelLabels>;
}
