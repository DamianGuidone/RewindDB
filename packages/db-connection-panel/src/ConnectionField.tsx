import { useId } from 'react';
import type { ConnectionField as FieldDefinition } from './types.js';

export interface ConnectionFieldViewProps {
  field: FieldDefinition;
  value: string | number | undefined;
  error?: string;
  disabled: boolean;
  onChange: (key: string, value: string | number | undefined) => void;
}

/** Un campo controlado, accesible y reutilizable de forma aislada. */
export function ConnectionFieldView({
  field,
  value,
  error,
  disabled,
  onChange,
}: ConnectionFieldViewProps) {
  const reactId = useId();
  const id = `${field.key}-${reactId}`;
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  const describedBy =
    [field.helpText ? helpId : null, error ? errorId : null].filter(Boolean).join(' ') ||
    undefined;

  const handleText = (next: string) =>
    onChange(field.key, field.kind === 'number' && next !== '' ? Number(next) : next || undefined);

  return (
    <div className="db-field" data-field={field.key}>
      <label htmlFor={id}>
        {field.label}
        {field.required ? <span aria-hidden="true"> *</span> : null}
      </label>

      {field.options ? (
        <select
          id={id}
          value={String(value ?? '')}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          onChange={(event) => handleText(event.target.value)}
        >
          <option value="">—</option>
          {field.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          type={field.kind === 'number' ? 'number' : 'text'}
          value={value === undefined || value === null ? '' : String(value)}
          placeholder={field.placeholder}
          autoComplete={field.autoComplete}
          min={field.min}
          max={field.max}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          onChange={(event) => handleText(event.target.value)}
        />
      )}

      {field.helpText ? (
        <small id={helpId} className="db-field-help">
          {field.helpText}
        </small>
      ) : null}
      {error ? (
        <span id={errorId} className="db-field-error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
