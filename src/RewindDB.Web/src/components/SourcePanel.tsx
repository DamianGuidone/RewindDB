import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  api,
  type Source,
  type SourceChangeSet,
  type SourceConnection,
  type SourceOptions,
} from '../api/client';
import { errorMessage, useAsync } from '../hooks/useAsync';
import { useI18n } from '../i18n/I18nProvider';
import { FolderTree } from './FolderTree';
import { HelpButton } from './HelpButton';
import { Icon } from './Icons';

function loadPreset(sourceId: string): Record<string, string> {
  if (!sourceId) return {};
  try {
    const parsed = JSON.parse(localStorage.getItem(`rewinddb.sourceOptions.${sourceId}`) ?? '{}') as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

const optionFields: ReadonlyArray<{ key: keyof SourceOptions; labelKey: string }> = [
  { key: 'owner', labelKey: 'WebOwner' },
  { key: 'repository', labelKey: 'WebRepository' },
  { key: 'baseRef', labelKey: 'WebBaseRef' },
  { key: 'project', labelKey: 'WebProjectName' },
  { key: 'host', labelKey: 'WebHost' },
  { key: 'path', labelKey: 'WebPath' },
  { key: 'organization', labelKey: 'WebOrganization' },
];

/** UC-12: campos que consume cada proveedor (según SourceProviderFactory). */
const fieldsBySource: Record<string, ReadonlyArray<keyof SourceOptions>> = {
  'azure-shelveset': ['organization'],
  'github-branch': ['owner', 'repository', 'baseRef'],
  'github-pr': ['owner', 'repository'],
  'azure-git-pr': ['organization', 'project', 'repository'],
  'gitlab-mr': ['host', 'project'],
  'git-local': ['path', 'baseRef'],
};

export interface SourcePanelProps {
  sources: Source[];
  /** Se llama con la carpeta ya materializada; habilita el cálculo del plan. */
  onFolder: (folder: string) => void;
  /** Abre el manual integrado en la pestaña de tokens de conexión. */
  onOpenTokensHelp?: () => void;
  onOpenHelp?: (sectionId: string) => void;
}

/**
 * Conexiones a servicios de origen (UC-11) + selector de origen y materialización.
 * El token se escribe en un campo password, se valida contra el servicio y queda
 * sólo en la memoria del servidor: nunca se guarda en el navegador ni se devuelve.
 */
export function SourcePanel({ sources, onFolder, onOpenTokensHelp, onOpenHelp }: SourcePanelProps) {
  const { t } = useI18n();
  const [sourceId, setSourceId] = useState(sources[0]?.id ?? '');
  const [options, setOptions] = useState<Record<string, string>>(() => loadPreset(sources[0]?.id ?? ''));
  const [outputExplorerOpen, setOutputExplorerOpen] = useState(false);
  const [presetNotice, setPresetNotice] = useState(false);
  const [changeId, setChangeId] = useState('');
  const [outputFolder, setOutputFolder] = useState('');
  const [connections, setConnections] = useState<SourceConnection[]>([]);
  const [tokens, setTokens] = useState<Record<string, string>>({});
  const [extras, setExtras] = useState<Record<string, string>>({});
  const [connBusy, setConnBusy] = useState<string | null>(null);
  const [connDetail, setConnDetail] = useState<Record<string, string>>({});
  const [connError, setConnError] = useState<Record<string, string>>({});
  const changes = useAsync(async (id: string) => (await api.sourceChanges({ sourceId: id, options: toOptions(options) })).sets);
  const materialize = useAsync(async (id: string, folder: string) =>
    api.materializeSource({ sourceId: sourceId, changeId: id, outputFolder: folder, options: toOptions(options) }));
  const sets: SourceChangeSet[] = changes.data ?? [];
  const selectedSet = sets.find((set) => set.id === changeId) ?? null;

  useEffect(() => {
    let alive = true;
    api.sourceConnections()
      .then((result) => { if (alive) setConnections(result); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, []);

  function visibleKeys(id: string): ReadonlyArray<keyof SourceOptions> {
    return fieldsBySource[id] ?? optionFields.map((field) => field.key);
  }

  const visibleFields = optionFields.filter((field) => visibleKeys(sourceId).includes(field.key));

  function toOptions(values: Record<string, string>): SourceOptions | undefined {
    const filled: Record<string, string> = {};
    for (const field of optionFields.filter((item) => visibleKeys(sourceId).includes(item.key))) {
      const value = values[field.key]?.trim();
      if (value) filled[field.key] = value;
    }
    return Object.keys(filled).length ? (filled as SourceOptions) : undefined;
  }

  function onOptionChange(key: string, event: ChangeEvent<HTMLInputElement>) {
    setPresetNotice(false);
    setOptions((previous) => ({ ...previous, [key]: event.target.value }));
  }

  function savePreset() {
    localStorage.setItem(
      `rewinddb.sourceOptions.${sourceId}`,
      JSON.stringify(toOptions(options) ?? {}),
    );
    setPresetNotice(true);
  }

  function statusText(connection: SourceConnection): string {
    return connection.status === 'session' ? t('SrcConfiguredSession')
      : connection.status === 'environment' ? t('SrcConfiguredEnv')
      : connection.status === 'local' ? t('SrcLocalNote')
      : t('SrcNotConfigured');
  }

  async function testConnection(connection: SourceConnection) {
    const service = connection.service;
    setConnBusy(service);
    setConnError((current) => ({ ...current, [service]: '' }));
    setConnDetail((current) => ({ ...current, [service]: '' }));
    try {
      const typedToken = tokens[service]?.trim() || undefined;
      const result = await api.testSourceConnection(service, service === 'git-local'
        ? { path: options.path?.trim() || undefined }
        : {
            token: typedToken,
            organization: service === 'azure'
              ? extras.azure?.trim() || options.organization?.trim() || undefined
              : undefined,
            host: service === 'gitlab' ? extras.gitlab?.trim() || undefined : undefined,
          });
      setConnections(result.connections);
      setConnDetail((current) => ({ ...current, [service]: result.detail }));
      if (typedToken) {
        setTokens((current) => ({ ...current, [service]: '' }));
      }
    } catch (cause) {
      setConnError((current) => ({ ...current, [service]: errorMessage(cause) }));
    } finally {
      setConnBusy(null);
    }
  }

  async function removeConnection(connection: SourceConnection) {
    const service = connection.service;
    setConnBusy(service);
    setConnError((current) => ({ ...current, [service]: '' }));
    try {
      setConnections(await api.removeSourceConnection(service));
      setConnDetail((current) => ({ ...current, [service]: '' }));
    } catch (cause) {
      setConnError((current) => ({ ...current, [service]: errorMessage(cause) }));
    } finally {
      setConnBusy(null);
    }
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
      <div className="panel-title-row">
        <h2 id="source-title">{t('WbSourcesTitle')}</h2>
        <HelpButton sectionId="tokens" onOpenHelp={onOpenHelp} />
      </div>

      <h3>{t('SrcConnections')}</h3>
      <p className="note">{t('SrcTokenOnlySession')}</p>
      {onOpenTokensHelp && (
        <button type="button" className="link" onClick={onOpenTokensHelp}>
          {t('SrcTokenHelp')}
        </button>
      )}
      {connections.map((connection) => (
        <div key={connection.service} className="connection-card">
          <div className="connection-head">
            <strong>{connection.displayName}</strong>
            {connection.status !== 'local' && (
              <span className="badge">{statusText(connection)}</span>
            )}
          </div>
          {connection.service === 'git-local' ? (
            <p className="note">{t('SrcLocalNote')}</p>
          ) : (
            <>
              <label>
                {t('SrcToken')}
                <input
                  type="password"
                  autoComplete="off"
                  aria-label={`${t('SrcToken')} ${connection.displayName}`}
                  value={tokens[connection.service] ?? ''}
                  onChange={(event) =>
                    setTokens((current) => ({ ...current, [connection.service]: event.target.value }))}
                />
              </label>
              {connection.service === 'azure' && (
                <label>
                  {t('WebOrganization')}
                  <input
                    aria-label={t('WebOrganization')}
                    autoComplete="off"
                    placeholder="mi-organizacion"
                    value={extras.azure ?? ''}
                    onChange={(event) =>
                      setExtras((current) => ({ ...current, azure: event.target.value }))}
                  />
                </label>
              )}
              {connection.service === 'gitlab' && (
                <label>
                  {t('WebHost')}
                  <input
                    aria-label={t('WebHost')}
                    autoComplete="off"
                    placeholder="https://gitlab.com"
                    value={extras.gitlab ?? ''}
                    onChange={(event) =>
                      setExtras((current) => ({ ...current, gitlab: event.target.value }))}
                  />
                </label>
              )}
            </>
          )}
          <div className="toolbar">
            <button
              type="button"
              className="action-button"
              aria-label={`${t('SrcTestConnection')} ${connection.displayName}`}
              disabled={connBusy === connection.service}
              onClick={() => void testConnection(connection)}
            >
              <Icon name="check" />
              {t('SrcTestConnection')}
            </button>
            {connection.status === 'session' && (
              <button
                type="button"
                className="action-button"
                aria-label={`${t('SrcRemoveSession')} ${connection.displayName}`}
                disabled={connBusy === connection.service}
                onClick={() => void removeConnection(connection)}
              >
                <Icon name="close" />
                {t('SrcRemoveSession')}
              </button>
            )}
          </div>
          {connDetail[connection.service] && (
            <p role="status" className="note">{connDetail[connection.service]}</p>
          )}
          {connError[connection.service] && (
            <p role="alert" className="error-text">{connError[connection.service]}</p>
          )}
        </div>
      ))}

      <form onSubmit={onSubmit} className="stack">
        <label>
          {t('WebOrigin')}
          <select
            aria-label={t('WebOrigin')}
            value={sourceId}
            onChange={(event) => {
              setSourceId(event.target.value);
              setOptions(loadPreset(event.target.value));
              setPresetNotice(false);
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
          {visibleFields.map((field) => (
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
        <div className="toolbar">
          <button type="button" className="action-button" onClick={savePreset} disabled={!sourceId}>
            <Icon name="save" />
            {t('SrcSavePreset')}
          </button>
          {presetNotice && <span role="status" className="note">{t('SrcPresetSaved')}</span>}
        </div>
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

      {selectedSet && (
        <div className="stack">
          <h3>{t('SrcMaterializePreview')}</h3>
          {selectedSet.changes.map((change, index) => (
            <details key={`${change.path}-${index}`} className="snippet-card">
              <summary><code>{change.path}</code> ({change.kind})</summary>
              <pre>{change.content.length > 4000 ? `${change.content.slice(0, 4000)}…` : change.content}</pre>
            </details>
          ))}
        </div>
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
        <button
          type="button"
          className="action-button"
          aria-expanded={outputExplorerOpen}
          aria-label={`${t('WbExploreFolder')}: ${t('WebOutputFolder')}`}
          onClick={() => setOutputExplorerOpen((current) => !current)}
        >
          <Icon name="files" />
          {t('WbExploreFolder')}
        </button>
        {outputExplorerOpen && (
          <FolderTree
            selectedFolder={outputFolder}
            onSelectFolder={(path) => {
              setOutputFolder(path);
              setOutputExplorerOpen(false);
            }}
          />
        )}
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
