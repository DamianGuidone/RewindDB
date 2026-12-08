import { useState } from 'react';
import { api, type ConnectionInput, type JournalEntryItem } from '../api/client';
import { errorMessage } from '../hooks/useAsync';
import { useI18n } from '../i18n/I18nProvider';
import { HelpButton } from './HelpButton';
import { Icon } from './Icons';
import type { HistoryEntry } from '../state/history';

export interface HistoryPanelProps {
  entries: HistoryEntry[];
  /** Conexión actual para consultar el journal del servidor (UC-25). */
  connection: ConnectionInput;
  onOpenHelp?: (sectionId: string) => void;
  onRepeat: (entry: HistoryEntry) => void;
  onClear: () => void;
}

/** Registro local de ejecuciones + journal del servidor para la conexión actual. */
export function HistoryPanel({ entries, connection, onRepeat, onClear, onOpenHelp }: HistoryPanelProps) {
  const { t } = useI18n();
  const [serverEntries, setServerEntries] = useState<JournalEntryItem[] | null>(null);
  const [journalFilter, setJournalFilter] = useState('');
  const [journalLoading, setJournalLoading] = useState(false);
  const [journalError, setJournalError] = useState<string | null>(null);

  async function loadJournal() {
    setJournalLoading(true);
    setJournalError(null);
    try {
      const result = await api.journalList(connection);
      setServerEntries(result.entries);
    } catch (cause) {
      setJournalError(errorMessage(cause));
    } finally {
      setJournalLoading(false);
    }
  }

  const visibleServerEntries = (serverEntries ?? []).filter((entry) =>
    !journalFilter.trim() || entry.scriptKey.toLowerCase().includes(journalFilter.trim().toLowerCase()));

  return (
    <div className="stack">
      <div className="panel-title-row">
        <h3>{t('WbHistoryTitle')}</h3>
        <HelpButton sectionId="undo" onOpenHelp={onOpenHelp} />
      </div>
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
                <td><button type="button" className="link" onClick={() => onRepeat(entry)}>{t('WbRepeat')}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h3>{t('HistServerJournal')}</h3>
      <p className="note">
        {connection.providerId || '—'} / {connection.database || '—'}
      </p>
      <div className="toolbar">
        <button
          type="button"
          className="action-button"
          disabled={!connection.providerId || journalLoading}
          title={!connection.providerId ? t('WbSelectEngine') : undefined}
          onClick={() => void loadJournal()}
        >
          <Icon name="history" />
          {journalLoading ? t('WbListing') : t('HistLoadJournal')}
        </button>
      </div>
      {journalError && <p role="alert" className="error-text">{journalError}</p>}
      {serverEntries && (
        <>
          <label>
            {t('WbFilterScripts')}
            <input
              aria-label={t('WbFilterScripts')}
              value={journalFilter}
              onChange={(event) => setJournalFilter(event.target.value)}
            />
          </label>
          {visibleServerEntries.length === 0 ? (
            <p role="status">{t('HistJournalEmpty')}</p>
          ) : (
            <table className="data">
              <thead>
                <tr>
                  <th scope="col">{t('WebScript')}</th>
                  <th scope="col">{t('HistAppliedAt')}</th>
                </tr>
              </thead>
              <tbody>
                {visibleServerEntries.map((entry) => (
                  <tr key={entry.scriptKey}>
                    <td><code>{entry.scriptKey}</code></td>
                    <td>{entry.appliedAt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </div>
  );
}
