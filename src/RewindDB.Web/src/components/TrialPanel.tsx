import { useI18n } from '../i18n/I18nProvider';
import { useEffect, useRef, useState } from 'react';
import { errorMessage } from '../hooks/useAsync';
import {
  api,
  isApiErrorStatus,
  type ConnectionInput,
  type Trial,
  type TrialResult,
} from '../api/client';
import { HelpButton } from './HelpButton';
import { Icon } from './Icons';
import { ResultsPanel } from './ResultsPanel';

export interface TrialPanelProps {
  connection: ConnectionInput;
  script: string;
  providerId: string;
  /** Inyectable en tests; en producción se usa el valor por defecto (60 s). */
  heartbeatMs?: number;
  /** Señal del editor: cada incremento abre la prueba si falta y ejecuta el SQL actual. */
  runSignal?: number;
  /** UC-30: ejecutar sólo este fragmento (selección del editor) al cambiar la señal. */
  runSelection?: { sql: string; signal: number } | null;
  onOpenHelp?: (sectionId: string) => void;
  /** Se avisa cada ejecución exitosa (UC-28: paso 3 del onboarding). */
  onExecuted?: () => void;
}

/** Modo prueba: transacción explícita con TTL y heartbeat del lado de la SPA. */
export function TrialPanel({ connection, script, providerId, heartbeatMs = 60_000, runSignal, runSelection, onOpenHelp, onExecuted }: TrialPanelProps) {
  const { t } = useI18n();
  const [trial, setTrial] = useState<Trial | null>(null);
  const [result, setResult] = useState<TrialResult | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [sessionHistory, setSessionHistory] = useState<
    { at: string; sql: string; statements: number; errors: number }[]
  >([]);
  const expiresAtRef = useRef<number | null>(null);
  const durationRef = useRef<number | null>(null);

  function armCountdown(expiresAtUtc: string) {
    const expires = Date.parse(expiresAtUtc);
    if (Number.isNaN(expires)) return;
    durationRef.current = expires - Date.now();
    expiresAtRef.current = expires;
    setSecondsLeft(Math.max(0, Math.ceil(durationRef.current / 1000)));
  }

  function renewCountdown() {
    if (durationRef.current === null) return;
    expiresAtRef.current = Date.now() + durationRef.current;
    setSecondsLeft(Math.max(0, Math.ceil(durationRef.current / 1000)));
  }

  function recordHistory(sql: string, executed: TrialResult) {
    setSessionHistory((previous) => [
      {
        at: new Date().toLocaleTimeString(),
        sql,
        statements: executed.statements.length,
        errors: executed.statements.filter((statement) => statement.error).length,
      },
      ...previous,
    ].slice(0, 10));
  }

  async function executeSql(sql: string, trialId: string) {
    const executed = await call(() => api.executeInTrial(trialId, sql));
    if (executed) {
      setResult(executed);
      recordHistory(sql, executed);
      renewCountdown();
      onExecuted?.();
    }
  }

  function handleFailure(cause: unknown) {
    if (isApiErrorStatus(cause, 404)) {
      setTrial(null);
      setResult(null);
      setNotice(t('WebTrialExpired'));
    } else {
      setError(errorMessage(cause));
    }
  }

  async function call<T>(action: () => Promise<T>): Promise<T | null> {
    setBusy(true);
    setError(null);
    try {
      return await action();
    } catch (cause: unknown) {
      handleFailure(cause);
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function onBegin() {
    const opened = await call(() => api.beginTrial(connection));
    if (opened) {
      setTrial(opened);
      setResult(null);
      setNotice(null);
      armCountdown(opened.expiresAtUtc);
    }
  }

  async function onExecute() {
    if (!trial || !script.trim()) return;
    await executeSql(script, trial.id);
  }

  function exportCsv() {
    if (!result) return;
    const escape = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;
    const header = [t('WebStatement'), t('WebElapsed'), t('WebError'), t('WebRows')].map(escape).join(',');
    const rows = result.statements.map((statement) => [
      statement.statement,
      statement.elapsedSeconds,
      statement.error ?? '',
      statement.rows ? statement.rows.length : 0,
    ].map(escape).join(','));
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `trial-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function onClose(action: 'commit' | 'rollback') {
    if (!trial) return;
    const id = trial.id;
    const closed = await call(() =>
      action === 'commit' ? api.commitTrial(id) : api.rollbackTrial(id));
    if (closed) {
      setTrial(null);
      setNotice(action === 'commit' ? t('WebTrialConfirmed') : t('WebTrialDiscarded'));
    }
  }

  const lastRunSignal = useRef(runSignal ?? 0);
  useEffect(() => {
    if (!runSignal || runSignal === lastRunSignal.current) return;
    lastRunSignal.current = runSignal;
    if (!providerId || !script.trim()) return;
    void (async () => {
      let active = trial;
      if (!active) {
        active = await call(() => api.beginTrial(connection));
        if (!active) return;
        setTrial(active);
        setResult(null);
        setNotice(null);
        armCountdown(active.expiresAtUtc);
      }
      await executeSql(script, active.id);
    })();
    // Sólo la señal dispara la ejecución; trial/script se leen al ejecutarla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runSignal]);

  const lastSelectionSignal = useRef(0);
  useEffect(() => {
    if (!runSelection || runSelection.signal === lastSelectionSignal.current) return;
    lastSelectionSignal.current = runSelection.signal;
    if (!providerId || !runSelection.sql.trim()) return;
    void (async () => {
      let active = trial;
      if (!active) {
        active = await call(() => api.beginTrial(connection));
        if (!active) return;
        setTrial(active);
        setResult(null);
        setNotice(null);
        armCountdown(active.expiresAtUtc);
      }
      await executeSql(runSelection.sql, active.id);
    })();
    // Sólo la señal dispara la ejecución; trial/conexión se leen al ejecutarla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runSelection]);

  useEffect(() => {
    if (!trial) {
      setSecondsLeft(null);
      return;
    }
    const timer = window.setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        await api.trialHeartbeat(trial.id);
        renewCountdown();
      } catch (cause: unknown) {
        handleFailure(cause);
      }
    }, heartbeatMs);
    return () => window.clearInterval(timer);
  }, [trial?.id, heartbeatMs]);

  // Cuenta regresiva visible del TTL (UC-24).
  useEffect(() => {
    if (!trial) return;
    const timer = window.setInterval(() => {
      if (expiresAtRef.current === null) return;
      setSecondsLeft(Math.max(0, Math.ceil((expiresAtRef.current - Date.now()) / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [trial?.id]);

  const expiryText = secondsLeft === null
    ? null
    : `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`;

  return (
    <section className="card" aria-labelledby="trial-title">
      <div className="panel-title-row">
        <h2 id="trial-title">{t('UiTrial')}</h2>
        <HelpButton sectionId="first" onOpenHelp={onOpenHelp} />
      </div>
      <p role="status">
        {trial ? (
          <>
            {t('WebTrialOpen')} <code>{trial.id}</code> · {t('WebTrialDdlSafe')} {trial.ddlRollbackSafe ? t('WebYes') : t('WebNo')}
            {expiryText && <> · {t('TrialExpiresIn', [expiryText])}</>}
          </>
        ) : (
          t('UiTrialNone')
        )}
      </p>
      <p className="note">
        {t('WebTrialEngine')} <code>{providerId}</code>. {t('WebTrialTtl')}
      </p>
      <div className="toolbar">
        <button type="button" className="action-button" onClick={onBegin} disabled={busy || !!trial}><Icon name="trial" />{t('WebTrialBegin')}</button>
        <button type="button" className="action-button primary" onClick={onExecute} disabled={busy || !trial || !script.trim()}><Icon name="execution" />{t('WebTrialExecute')}</button>
        <button type="button" className="action-button" onClick={() => onClose('commit')} disabled={busy || !trial}><Icon name="check" />{t('WebConfirm')}</button>
        <button type="button" className="action-button" onClick={() => onClose('rollback')} disabled={busy || !trial}><Icon name="close" />{t('UiDiscard')}</button>
      </div>
      {error && <p role="alert" className="error-text">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {trial && trial.warnings.length > 0 && (
        <ul className="messages">{trial.warnings.map((warning, i) => <li key={i}>{warning}</li>)}</ul>
      )}
      {result && (
        <>
          <div className="toolbar">
            <button type="button" className="action-button" onClick={exportCsv} disabled={busy}>
              <Icon name="save" />
              {t('TrialExport')}
            </button>
          </div>
          <table className="data">
            <thead>
              <tr>
                <th scope="col">{t('WebStatement')}</th>
                <th scope="col">{t('WebElapsed')}</th>
                <th scope="col">{t('WebError')}</th>
                <th scope="col">{t('WebRows')}</th>
              </tr>
            </thead>
            <tbody>
              {result.statements.map((statement, index) => (
                <tr key={index}>
                  <td><code>{statement.statement}</code></td>
                  <td>{String(statement.elapsedSeconds)}</td>
                  <td>{statement.error ?? t('WebNone')}</td>
                  <td>{statement.rows ? String(statement.rows.length) : '0'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ResultsPanel title={t('WebTrialWarnings')} messages={result.warnings} />
        </>
      )}
      {sessionHistory.length > 0 && (
        <>
          <h3>{t('TrialSessionHistory')}</h3>
          <table className="data">
            <thead>
              <tr>
                <th scope="col">{t('TrialHistoryWhen')}</th>
                <th scope="col">{t('WebStatement')}</th>
                <th scope="col">{t('WebError')}</th>
                <th scope="col" aria-label={t('WbRepeat')} />
              </tr>
            </thead>
            <tbody>
              {sessionHistory.map((entry, index) => (
                <tr key={index}>
                  <td>{entry.at}</td>
                  <td>
                    <code title={entry.sql}>{entry.sql.trim().split('\n')[0].slice(0, 60)}</code>{' '}
                    <small>({entry.statements})</small>
                  </td>
                  <td>{entry.errors}</td>
                  <td>
                    <button
                      type="button"
                      className="link"
                      disabled={!trial || busy}
                      onClick={() => void executeSql(entry.sql, trial!.id)}
                    >
                      {t('WbRepeat')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
