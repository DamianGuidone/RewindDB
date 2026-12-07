import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api, type ScriptBrowse, type ScriptDirectory, type ScriptListItem } from '../api/client';
import { useI18n } from '../i18n/I18nProvider';
import { useAsync } from '../hooks/useAsync';
import { Icon } from './Icons';

export interface LocalFolderPanelProps {
  /** Carpeta persistida del workspace: se precarga y se lista al abrir. */
  initialFolder?: string;
  /** Fija la carpeta y las rutas canónicas que el usuario quiere ejecutar. */
  onUse: (folder: string, paths: string[]) => void;
}

/** Listado de .sql de una carpeta local, leído siempre por la API, con explorador de árbol. */
export function LocalFolderPanel({ initialFolder = '', onUse }: LocalFolderPanelProps) {
  const { t } = useI18n();
  const [folder, setFolder] = useState(initialFolder);
  const [checked, setChecked] = useState<string[]>([]);
  const [explorerOpen, setExplorerOpen] = useState(false);
  const [rootsBrowse, setRootsBrowse] = useState<ScriptBrowse | null>(null);
  const [childrenByPath, setChildrenByPath] = useState<Record<string, ScriptDirectory[]>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const listing = useAsync(async (value: string) => api.scriptList(value));
  const data = listing.data;
  const scripts: ScriptListItem[] = data?.scripts ?? [];
  const roots = rootsBrowse?.roots ?? data?.roots ?? [];

  async function list(value: string) {
    try {
      const result = await listing.run(value);
      listing.setData(result);
    } catch {
      // useAsync ya expone el error
    }
  }

  useEffect(() => {
    let alive = true;
    api.browseScripts()
      .then((result) => { if (alive) setRootsBrowse(result); })
      .catch(() => undefined);
    if (initialFolder.trim()) void list(initialFolder);
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [lastInitial, setLastInitial] = useState(initialFolder);
  useEffect(() => {
    if (initialFolder !== lastInitial) {
      setLastInitial(initialFolder);
      if (initialFolder.trim()) {
        setFolder(initialFolder);
        void list(initialFolder);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFolder, lastInitial]);

  useEffect(() => {
    if (data) setChecked(data.scripts.filter((script) => script.selected).map((script) => script.path));
  }, [data]);

  async function onList(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!folder.trim()) return;
    await list(folder);
  }

  function toggle(path: string) {
    setChecked((current) =>
      current.includes(path) ? current.filter((item) => item !== path) : [...current, path]);
  }

  async function toggleExpand(directory: ScriptDirectory) {
    const path = directory.path;
    const isOpen = Boolean(expanded[path]);
    setExpanded((current) => ({ ...current, [path]: !isOpen }));
    if (!isOpen && !(path in childrenByPath)) {
      try {
        const result = await api.browseScripts(path);
        setChildrenByPath((current) => ({ ...current, [path]: result.directories }));
      } catch {
        setChildrenByPath((current) => ({ ...current, [path]: [] }));
      }
    }
  }

  function chooseFolder(path: string) {
    setFolder(path);
    void list(path);
  }

  function renderTree(directories: ScriptDirectory[], depth: number): ReactNode {
    return directories.map((directory) => {
      const children = childrenByPath[directory.path];
      return (
        <div key={directory.path}>
          <div className="folder-row" style={{ paddingLeft: depth * 14 }}>
            <button
              type="button"
              className="folder-chevron"
              aria-expanded={Boolean(expanded[directory.path])}
              aria-label={`${t('WbExploreFolder')}: ${directory.name}`}
              onClick={() => void toggleExpand(directory)}
            >
              {expanded[directory.path] ? '▾' : '▸'}
            </button>
            <button
              type="button"
              className="folder-name"
              aria-current={folder === directory.path ? 'true' : undefined}
              title={directory.path}
              onClick={() => chooseFolder(directory.path)}
            >
              {directory.name}
            </button>
          </div>
          {expanded[directory.path] && (
            children === undefined ? (
              <p className="note" style={{ paddingLeft: (depth + 1) * 14 }}>…</p>
            ) : children.length === 0 ? (
              <p className="note folder-empty" style={{ paddingLeft: (depth + 1) * 14 }}>{t('WbNoFolders')}</p>
            ) : (
              renderTree(children, depth + 1)
            )
          )}
        </div>
      );
    });
  }

  return (
    <div className="stack">
      <form onSubmit={onList} className="toolbar">
        <label>
          {t('WbLocalFolder')}
          <input
            aria-label={t('WbLocalFolder')}
            value={folder}
            onChange={(event) => setFolder(event.target.value)}
            placeholder="C:\\RewindDB\\scripts"
          />
        </label>
        <button type="submit" disabled={!folder.trim() || listing.loading}>
          {listing.loading ? t('WbListing') : t('WbListFiles')}
        </button>
        <button
          type="button"
          className="action-button"
          aria-expanded={explorerOpen}
          onClick={() => setExplorerOpen((current) => !current)}
        >
          <Icon name="files" />
          {t('WbExploreFolder')}
        </button>
      </form>

      {roots.length > 0 && (
        <p className="note">
          {t('WbAllowedRoots')}: {roots.map((root) => <code key={root}>{root} </code>)}
        </p>
      )}
      {!data && <p className="note">{t('WbExploreHint')}</p>}

      {explorerOpen && (
        <div className="folder-tree" role="region" aria-label={t('WbExploreFolder')}>
          {rootsBrowse && rootsBrowse.directories.length > 0
            ? renderTree(rootsBrowse.directories, 0)
            : <p className="note">{t('WbNoFolders')}</p>}
        </div>
      )}

      {listing.error && <p role="alert" className="error-text">{listing.error}</p>}

      {data && (
        <>
          <p role="status"><code>{data.folder}</code></p>
          {scripts.length === 0 ? (
            <p role="status">{t('WbNoScripts')}</p>
          ) : (
            <>
              <table className="data">
                <thead>
                  <tr>
                    <th scope="col">{t('WbInclude')}</th>
                    <th scope="col">{t('WebScript')}</th>
                    <th scope="col">{t('WebRollback')}</th>
                    <th scope="col">#</th>
                  </tr>
                </thead>
                <tbody>
                  {scripts.map((script) => (
                    <tr key={script.path}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`${t('WbInclude')} ${script.name}`}
                          checked={checked.includes(script.path)}
                          onChange={() => toggle(script.path)}
                        />
                      </td>
                      <td><code>{script.path}</code></td>
                      <td>{script.rollbackPath ? <code>{script.rollbackPath}</code> : t('WbNoRollback')}</td>
                      <td>{String(script.order)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="toolbar">
                <button type="button" onClick={() => onUse(data.folder, checked)} disabled={checked.length === 0}>
                  {t('WbUseSelection')}
                </button>
                <span role="status">{t('WbSelectedCount', [String(checked.length), String(scripts.length)])}</span>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
