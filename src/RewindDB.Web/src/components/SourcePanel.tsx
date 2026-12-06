import { useI18n } from '../i18n/I18nProvider';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  api,
  type Source,
  type SourceChangeSet,
  type SourceOptions,
} from '../api/client';
import { useAsync } from '../hooks/useAsync';

const optionFields: ReadonlyArray<{ key: keyof SourceOptions; labelKey: string }> = [
  { key: 'owner', labelKey: 'WebOwner' },
  { key: 'repository', labelKey: 'WebRepository' },
  { key: 'baseRef', labelKey: 'WebBaseRef' },
  { key: 'project', labelKey: 'WebProjectName' },
  { key: 'host', labelKey: 'WebHost' },
  { key: 'path', labelKey: 'WebPath' },
  { key: 'organization', labelKey: 'WebOrganization' },
];

export interface SourcePanelProps {
  sources: Source[];
  /** Se llama con la carpeta ya materializada; habilita el cálculo del plan. */
  onFolder: (folder: string) => void;
}

/** Selector de origen y materialización. Sin credenciales: las opciones son públicas. */
export function SourcePanel({ sources, onFolder }: SourcePanelProps) {
  const { t } = useI18n();
  const [sourceId, setSourceId] = useState(sources[0]?.id ?? '');
  const [options, setOptions] = useState<Record<string, string>>({});
  const [changeId, setChangeId] = useState('');
  const [outputFolder, setOutputFolder] = useState('');
  const changes = useAsync(async (id: string) => (await api.sourceChanges({ sourceId: id, options: toOptions(options) })).sets);
  const materialize = useAsync(async (id: string, folder: string) =>
    api.materializeSource({ sourceId: sourceId, changeId: id, outputFolder: folder, options: toOptions(options) }));
  const sets: SourceChangeSet[] = changes.data ?? [];

  function toOptions(values: Record<string, string>): SourceOptions | undefined {
    const filled: Record<string, string> = {};
    for (const field of optionFields) {
      const value = values[field.key]?.trim();
      if (value) filled[field.key] = value;
    }
    return Object.keys(filled).length ? (filled as SourceOptions) : undefined;
  }

  function onOptionChange(key: string, event: ChangeEvent<HTMLInputElement>) {
    setOptions((previous) => ({ ...previous, [key]: event.target.value }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sourceId) return;
    try {
      const result = await changes.run(sourceId);
      changes.setData(result);
      setChangeId('');
    } catch {
      // useAsync ya expone el mensaje en changes.error
    }
  }

  async function onMaterialize() {
    if (!changeId || !outputFolder.trim()) return;
    try {
      const result = await materialize.run(changeId, outputFolder);
      materialize.setData(result);
      onFolder(outputFolder);
    } catch {
      // useAsync ya expone el mensaje en materialize.error
    }
  }

  return (
    <section className="card" aria-labelledby="source-title">
      <h2 id="source-title">{t('WebSourceTitle')}</h2>
      <form onSubmit={onSubmit} className="stack">
        <label>
          {t('WebOrigin')}
          <select
            aria-label={t('WebOrigin')}
            value={sourceId}
            onChange={(event) => {
              setSourceId(event.target.value);
              changes.setData(null);
              setChangeId('');
            }}
          >
            {sources.map((source) => (
              <option key={source.id} value={source.id}>
                {source.displayName}
              </option>
            ))}
          </select>
        </label>
        <div className="grid options">
          {optionFields.map((field) => (
            <label key={field.key}>
              {t(field.labelKey)}
              <input
                aria-label={t(field.labelKey)}
                value={options[field.key] ?? ''}
                onChange={(event) => onOptionChange(field.key, event)}
              />
            </label>
          ))}
        </div>
        <button type="submit" disabled={!sourceId || changes.loading}>
          {changes.loading ? t('WebSearching') : t('WebSearchChanges')}
        </button>
      </form>

      {changes.error && <p role="alert" className="error-text">{changes.error}</p>}

      {sets.length > 0 && (
        <fieldset className="stack">
          <legend>{t('WebChangeSets')}</legend>
          {sets.map((set) => (
            <label key={set.id} className="choice">
              <input
                type="radio"
                name="change-set"
                value={set.id}
                checked={changeId === set.id}
                onChange={() => setChangeId(set.id)}
              />
              <span>{set.name} <small>({set.origin}, {set.changes.length} {t('WebScript')})</small></span>
            </label>
          ))}
        </fieldset>
      )}

      <div className="stack">
        <label>
          {t('WebOutputFolder')}
          <input
            aria-label={t('WebOutputFolder')}
            value={outputFolder}
            onChange={(event) => setOutputFolder(event.target.value)}
            placeholder={t('WebOutputFolderPlaceholder')}
          />
        </label>
        <button type="button" onClick={onMaterialize} disabled={!changeId || !outputFolder.trim() || materialize.loading}>
          {materialize.loading ? t('WebMaterializing') : t('WebMaterialize')}
        </button>
        {materialize.data && (
          <p role="status">{t('WebMaterialized', [String(materialize.data.count), outputFolder])}</p>
        )}
        {materialize.error && <p role="alert" className="error-text">{materialize.error}</p>}
      </div>
    </section>
  );
}
