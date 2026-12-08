import { useEffect, useState, type FormEvent } from 'react';
import {
  api,
  type ScriptBrowse,
  type ScriptDirectory,
  type ScriptList,
  type ScriptListItem,
} from '../api/client';
import { useI18n } from '../i18n/I18nProvider';
import { errorMessage, useAsync } from '../hooks/useAsync';
import { FolderTree } from './FolderTree';
import { HelpButton } from './HelpButton';
import { Icon } from './Icons';

export interface LocalFolderPanelProps {
  /** Carpeta persistida del workspace: se precarga y se lista al abrir. */
  initialFolder?: string;
  /** Fija la carpeta y las rutas canónicas que el usuario quiere ejecutar. */
  onUse: (folder: string, paths: string[]) => void;
  /** Abre un archivo del árbol o de la lista en el editor. */
  onOpenScript?: (item: ScriptListItem, folder: string) => void;
  onOpenHelp?: (sectionId: string) => void;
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
export function LocalFolderPanel({ initialFolder = '', onUse, onOpenScript, onOpenHelp }: LocalFolderPanelProps) {
  const { t } = useI18n();
  const [folder, setFolder] = useState(initialFolder);
  const [checked, setChecked] = useState<string[]>([]);
  const [explorerOpen, setExplorerOpen] = useState(false);
  const [rootsBrowse, setRootsBrowse] = useState<ScriptBrowse | null>(null);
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

  return (
    <div className="stack">
      <div className="panel-title-row">
        <h3>{t('WbFilesTitle')}</h3>
        <HelpButton sectionId="files" onOpenHelp={onOpenHelp} />
      </div>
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
        <FolderTree
          selectedFolder={folder}
          onSelectFolder={chooseFolder}
          onOpenFile={(file, folderPath) => void openFile(file, folderPath)}
        />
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
