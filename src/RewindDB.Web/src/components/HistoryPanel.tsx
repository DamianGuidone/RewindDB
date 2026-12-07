import { useI18n } from '../i18n/I18nProvider';
import type { HistoryEntry } from '../state/history';

export interface HistoryPanelProps {
  entries: HistoryEntry[];
  onRepeat: (entry: HistoryEntry) => void;
  onClear: () => void;
}

/** Registro local de ejecuciones; permite repetir una configuración anterior. */
export function HistoryPanel({ entries, onRepeat, onClear }: HistoryPanelProps) {
  const { t } = useI18n();

  return (
    <div className="stack">
      <div className="toolbar">
        <button type="button" onClick={onClear} disabled={entries.length === 0}>
          {t('WbClearHistory')}
        </button>
        <span className="note">{t('WbShortcuts')}</span>
      </div>
      {entries.length === 0 ? (
        <p role="status">{t('WbHistoryEmpty')}</p>
      ) : (
        <table className="data">
          <thead>
            <tr>
              <th scope="col">{t('WebElapsed')}</th>
              <th scope="col">{t('WebScript')}</th>
              <th scope="col">{t('WbExecutionTitle')}</th>
              <th scope="col">{t('WebResult')}</th>
              <th scope="col">{t('WbRepeat')}</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id}>
                <td>{new Date(entry.at).toLocaleString()}</td>
                <td>{String(entry.executed)} · {entry.providerId}/{entry.database}</td>
                <td>{entry.success ? t('WebSuccess') : t('WebWithErrors')}</td>
                <td>{entry.messages.length}</td>
                <td><button type="button" className="link" onClick={() => onRepeat(entry)}>{t('WbRepeat')}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
