import { useEffect, useState, type ReactNode } from 'react';
import { api, type ScriptBrowse, type ScriptDirectory } from '../api/client';
import { useI18n } from '../i18n/I18nProvider';

export interface FolderTreeProps {
  /** Carpeta actualmente elegida (se marca en el árbol). */
  selectedFolder?: string;
  onSelectFolder: (path: string) => void;
  /** Si se pasa, las carpetas expandidas también muestran sus `.sql` clicables. */
  onOpenFile?: (file: ScriptDirectory, folderPath: string) => void;
}

/**
 * Árbol de carpetas permitidas (UC-20): raíces + hijos lazy desde
 * `GET /api/scripts/browse`. Lo comparten Archivos locales y el Plan.
 */
export function FolderTree({ selectedFolder, onSelectFolder, onOpenFile }: FolderTreeProps) {
  const { t } = useI18n();
  const [rootsBrowse, setRootsBrowse] = useState<ScriptBrowse | null>(null);
  const [browseByPath, setBrowseByPath] = useState<Record<string, ScriptBrowse>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let alive = true;
    api.browseScripts()
      .then((result) => { if (alive) setRootsBrowse(result); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, []);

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
              aria-current={selectedFolder === directory.path ? 'true' : undefined}
              title={directory.path}
              onClick={() => onSelectFolder(directory.path)}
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
                {onOpenFile && browse.files.map((file) => (
                  <div
                    key={file.path}
                    className="folder-row folder-file"
                    style={{ paddingLeft: (depth + 1) * 14 + 22 }}
                  >
                    <button
                      type="button"
                      className="folder-name"
                      title={file.path}
                      onClick={() => onOpenFile(file, directory.path)}
                    >
                      {file.name}
                    </button>
                  </div>
                ))}
                {browse.directories.length === 0 && (!onOpenFile || browse.files.length === 0) && (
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
    <div className="folder-tree" role="region" aria-label={t('WbExploreFolder')}>
      {rootsBrowse && rootsBrowse.directories.length > 0
        ? renderTree(rootsBrowse.directories, 0)
        : <p className="note">{t('WbNoFolders')}</p>}
    </div>
  );
}
