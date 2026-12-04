import { useId, useState, type FormEvent } from 'react';
import { ConnectionFieldView } from './ConnectionField.js';
import { defaultConnectionFields } from './schema.js';
import { defaultLabels, type ConnectionPanelProps } from './types.js';
import { validateConnection, type FieldErrors } from './validate.js';

/**
 * Panel de conexión controlado. No hace fetch, no guarda secretos y no conoce
 * RewindDB: recibe motores, esquema de campos y callbacks por props.
 */
export function ConnectionPanel({
  engines,
  value,
  onChange,
  onSubmit,
  errors: externalErrors,
  disabled = false,
  loading = false,
  fields = defaultConnectionFields,
  submitLabel,
  title,
  className,
  id,
  labels: labelOverrides,
}: ConnectionPanelProps) {
  const reactId = useId();
  const formId = id ?? `db-connection-${reactId}`;
  const engineId = `${formId}-engine`;
  const engineErrorId = `${engineId}-error`;
  const [internalErrors, setInternalErrors] = useState<FieldErrors>({});

  const labels = { ...defaultLabels, ...labelOverrides };
  const errors: FieldErrors = { ...internalErrors, ...externalErrors };
  const blocked = disabled || loading;

  const update = (key: string, next: string | number | undefined) => {
    onChange({ ...value, [key]: next });
    if (internalErrors[key]) {
      setInternalErrors((current) => {
        const copy = { ...current };
        delete copy[key];
        return copy;
      });
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = validateConnection(value, fields, engines, labels);
    setInternalErrors(found);
    if (Object.keys(found).length === 0) onSubmit?.(value);
  };

  return (
    <form
      className={['db-connection-panel', className].filter(Boolean).join(' ')}
      id={formId}
      onSubmit={handleSubmit}
      aria-label={title ?? labels.title}
      aria-busy={loading}
      noValidate
    >
      <fieldset disabled={blocked}>
        <legend>{title ?? labels.title}</legend>

        <div className="db-field" data-field="providerId">
          <label htmlFor={engineId}>{labels.engine}</label>
          <select
            id={engineId}
            value={value.providerId ?? ''}
            disabled={blocked || engines.length === 0}
            aria-invalid={Boolean(errors.providerId)}
            aria-describedby={errors.providerId ? engineErrorId : undefined}
            onChange={(event) => update('providerId', event.target.value || undefined)}
          >
            <option value="">—</option>
            {engines.map((engine) => (
              <option key={engine.id} value={engine.id}>
                {engine.displayName}
              </option>
            ))}
          </select>
          {engines.length === 0 ? <small>{labels.noEngines}</small> : null}
          {errors.providerId ? (
            <span id={engineErrorId} className="db-field-error" role="alert">
              {errors.providerId}
            </span>
          ) : null}
        </div>

        {fields.map((field) => (
          <ConnectionFieldView
            key={field.key}
            field={field}
            value={value[field.key]}
            error={errors[field.key]}
            disabled={blocked}
            onChange={update}
          />
        ))}

        <button type="submit" disabled={blocked}>
          {loading ? labels.loading : (submitLabel ?? labels.submit)}
        </button>
      </fieldset>
    </form>
  );
}
