import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  api,
  type ScriptBrowse,
  type ScriptDirectory,
  type ScriptList,
  type ScriptListItem,
} from '../api/client';
import { useI18n } from '../i18n/I18nProvider';
import { errorMessage, useAsync } from '../hooks/useAsync';
import { Icon } from './Icons';

export interface LocalFolderPanelProps {
  /** Carpeta persistida del workspace: se precarga y se lista al abrir. */
  initialFolder?: string;
  /** Fija la carpeta y las rutas canónicas que el usuario quiere ejecutar. */
  onUse: (folder: string, paths: string[]) => void;
  /** Abre un archivo del árbol o de la lista en el editor. */
  onOpenScript?: (item: ScriptListItem, folder: string) => void;
}

function loadRecents(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem('rewinddb.recentFolders') ?? '[]') as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string').slice(0, 5)
      : [];
  } catch {
    return [];
  }
}

/** Listado de .sql de una carpeta local, leído siempre por la API, con explorador de árbol. */
export function LocalFolderPanel({ initialFolder = '', onUse, onOpenScript }: LocalFolderPanelProps) {
  const { t } = useI18n();
  const [folder, setFolder] = useState(initialFolder);
  const [checked, setChecked] = useState<string[]>([]);
  const [explorerOpen, setExplorerOpen] = useState(false);
  const [rootsBrowse, setRootsBrowse] = useState<ScriptBrowse | null>(null);
  const [browseByPath, setBrowseByPath] = useState<Record<string, ScriptBrowse>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [filter, setFilter] = useState('');
  const [newName, setNewName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [recents, setRecents] = useState<string[]>(loadRecents);
  const listing = useAsync(async (value: string) => api.scriptList(value));
  const data = listing.data;
  const scripts: ScriptListItem[] = data?.scripts ?? [];
  const roots = rootsBrowse?.roots ?? data?.roots ?? [];
  const visibleScripts = scripts.filter((script) =>
    !filter.trim() ||
    `${script.name} ${script.path}`.toLowerCase().includes(filter.trim().toLowerCase()));

  function rememberFolder(value: string) {
    setRecents((previous) => {
      const next = [value, ...previous.filter((item) => item !== value)].slice(0, 5);
      localStorage.setItem('rewinddb.recentFolders', JSON.stringify(next));
      return next;
    });
  }

  async function list(value: string, preserve = false): Promise<ScriptList | null> {
    const previousChecked = checked;
    const previousPaths = data?.scripts.map((script) => script.path) ?? [];
    try {
      const result = await listing.run(value);
      listing.setData(result);
      rememberFolder(result.folder);
      if (preserve) {
        setChecked(result.scripts
          .filter((script) =>
            previousChecked.includes(script.path) ||
            (!previousPaths.includes(script.path) && script.selected))
          .map((script) => script.path));
      } else {
        setChecked(result.scripts.filter((script) => script.selected).map((script) => script.path));
      }
      return result;
    } catch {
      return null; // useAsync ya expone el error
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
    if (!isOpen && !(path in browseByPath)) {
      try {
        const result = await api.browseScripts(path);
        setBrowseByPath((current) => ({ ...current, [path]: result }));
      } catch {
        setBrowseByPath((current) => ({
          ...current,
          [path]: { folder: path, roots: [], parent: null, directories: [], files: [] },
        }));
      }
    }
  }

  async function openFile(file: ScriptDirectory, folderPath: string) {
    setFolder(folderPath);
    const result = await list(folderPath, true);
    const item = result?.scripts.find((script) => script.path === file.path) ?? {
      path: file.path,
      name: file.name,
      rollbackPath: null,
      selected: true,
      order: 0,
    };
    onOpenScript?.(item, folderPath);
  }

  async function createScript() {
    setNotice(null);
    setCreateError(null);
    if (!data || !newName.trim()) return;
    const base = newName.trim().split(/[\\/]/).pop() ?? newName.trim();
    const name = base.toLowerCase().endsWith('.sql') ? base : `${base}.sql`;
    if (data.scripts.some((script) => script.name.toLowerCase() === name.toLowerCase())) {
      setCreateError(t('WbFileExists'));
      return;
    }
    try {
      await api.saveScriptContent({ path: `${data.folder}\\${name}`, content: '' });
      setNewName('');
      setNotice(t('WbScriptCreated'));
      await list(data.folder, true);
    } catch (cause) {
      setCreateError(errorMessage(cause));
    }
  }

  function chooseFolder(path: string) {
    setFolder(path);
    void list(path);
  }

  function renderTree(directories: ScriptDirectory[], depth: number): ReactNode {
    return directories.map((directory) => {
      const browse = browseByPath[directory.path];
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
            browse === undefined ? (
              <p className="note" style={{ paddingLeft: (depth + 1) * 14 }}>…</p>
            ) : (
              <>
                {renderTree(browse.directories, depth + 1)}
                {browse.files.map((file) => (
                  <div
                    key={file.path}
                    className="folder-row folder-file"
                    style={{ paddingLeft: (depth + 1) * 14 + 22 }}
                  >
                    <button
                      type="button"
                      className="folder-name"
                      title={file.path}
                      onClick={() => void openFile(file, directory.path)}
                    >
                      {file.name}
                    </button>
                  </div>
                ))}
                {browse.directories.length === 0 && browse.files.length === 0 && (
                  <p className="note folder-empty" style={{ paddingLeft: (depth + 1) * 14 }}>{t('WbNoFolders')}</p>
                )}
              </>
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
        <button
          type="button"
          className="action-button"
          disabled={!folder.trim() || listing.loading}
          onClick={() => void list(folder, true)}
        >
          <Icon name="refresh" />
          {t('WbRefresh')}
        </button>
      </form>

      {recents.length > 0 && (
        <div className="toolbar recents">
          <span className="note">{t('WbRecentFolders')}:</span>
          {recents.map((recent) => (
            <button
              key={recent}
              type="button"
              className="link"
              onClick={() => { setFolder(recent); void list(recent); }}
            >
              {recent}
            </button>
          ))}
        </div>
      )}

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
          <div className="toolbar">
            <label>
              {t('WbFilterScripts')}
              <input
                aria-label={t('WbFilterScripts')}
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              />
            </label>
          </div>
          <div className="toolbar">
            <label>
              {t('WbNewScript')}
              <input
                aria-label={t('WbNewScript')}
                value={newName}
                placeholder="mi_script"
                onChange={(event) => setNewName(event.target.value)}
              />
            </label>
            <button
              type="button"
              className="action-button"
              disabled={!newName.trim()}
              onClick={() => void createScript()}
            >
              <Icon name="save" />
              {t('WbCreateScript')}
            </button>
          </div>
          {notice && <p role="status" className="note">{notice}</p>}
          {createError && <p role="alert" className="error-text">{createError}</p>}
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
                  {visibleScripts.map((script) => (
                    <tr key={script.path}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`${t('WbInclude')} ${script.name}`}
                          checked={checked.includes(script.path)}
                          onChange={() => toggle(script.path)}
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="link"
                          title={script.path}
                          onClick={() => onOpenScript?.(script, data.folder)}
                        >
                          {script.path}
                        </button>
                      </td>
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
