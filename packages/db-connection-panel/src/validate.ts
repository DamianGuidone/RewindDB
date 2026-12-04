import type {
  ConnectionField,
  ConnectionValue,
  EngineOption,
  PanelLabels,
} from './types.js';

export type FieldErrors = Record<string, string>;

/**
 * Validación pura y reutilizable: puede usarse en cualquier proyecto,
 * con cualquier esquema de campos y sin depender de React.
 */
export function validateConnection(
  value: ConnectionValue,
  fields: readonly ConnectionField[],
  engines: readonly EngineOption[],
  labels: PanelLabels,
): FieldErrors {
  const errors: FieldErrors = {};

  if (!value.providerId || !engines.some((engine) => engine.id === value.providerId)) {
    errors.providerId = labels.unknownEngine;
  }

  for (const field of fields) {
    const raw = value[field.key];
    const empty = raw === undefined || raw === null || String(raw).trim() === '';

    if (field.required && empty) {
      errors[field.key] = labels.required.replace('{field}', field.label);
      continue;
    }

    if (field.kind === 'number' && !empty) {
      const parsed = Number(raw);
      const outOfRange =
        !Number.isFinite(parsed) ||
        (field.min !== undefined && parsed < field.min) ||
        (field.max !== undefined && parsed > field.max);
      if (outOfRange) {
        errors[field.key] = labels.invalidNumber.replace('{field}', field.label);
      }
    }
  }

  return errors;
}
