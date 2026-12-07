import { useEffect, useState, type FormEvent } from 'react';
import { api, type ScriptListItem } from '../api/client';
import { useI18n } from '../i18n/I18nProvider';
import { useAsync } from '../hooks/useAsync';

export interface LocalFolderPanelProps {
  /** Fija la carpeta y las rutas canónicas que el usuario quiere ejecutar. */
  onUse: (folder: string, paths: string[]) => void;
}

/** Listado de .sql de una carpeta local, leído siempre por la API. */
export function LocalFolderPanel({ onUse }: LocalFolderPanelProps) {
  const { t } = useI18n();
  const [folder, setFolder] = useState('');
  const [checked, setChecked] = useState<string[]>([]);
  const listing = useAsync(async (value: string) => api.scriptList(value));
  const data = listing.data;
  const scripts: ScriptListItem[] = data?.scripts ?? [];

  useEffect(() => {
    if (data) setChecked(data.scripts.filter((script) => script.selected).map((script) => script.path));
  }, [data]);

  async function onList(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!folder.trim()) return;
    try {
      const result = await listing.run(folder);
      listing.setData(result);
    } catch {
      // useAsync ya expone el error
    }
  }

  function toggle(path: string) {
    setChecked((current) =>
      current.includes(path) ? current.filter((item) => item !== path) : [...current, path]);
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
      </form>

      {listing.error && <p role="alert" className="error-text">{listing.error}</p>}

      {data && (
        <>
          <p role="status"><code>{data.folder}</code></p>
          <p className="note">
            {t('WbAllowedRoots')}: {data.roots.map((root) => <code key={root}>{root} </code>)}
          </p>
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
