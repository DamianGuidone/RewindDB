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
}

/** Modo prueba: transacción explícita con TTL y heartbeat del lado de la SPA. */
export function TrialPanel({ connection, script, providerId, heartbeatMs = 60_000, runSignal }: TrialPanelProps) {
  const { t } = useI18n();
  const [trial, setTrial] = useState<Trial | null>(null);
  const [result, setResult] = useState<TrialResult | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
    }
  }

  async function onExecute() {
    if (!trial || !script.trim()) return;
    const executed = await call(() => api.executeInTrial(trial.id, script));
    if (executed) setResult(executed);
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
      }
      const executed = await call(() => api.executeInTrial(active.id, script));
      if (executed) setResult(executed);
    })();
    // Sólo la señal dispara la ejecución; trial/script se leen al ejecutarla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runSignal]);

  useEffect(() => {
    if (!trial) return;
    const timer = window.setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        await api.trialHeartbeat(trial.id);
      } catch (cause: unknown) {
        handleFailure(cause);
      }
    }, heartbeatMs);
    return () => window.clearInterval(timer);
  }, [trial?.id, heartbeatMs]);

  return (
    <section className="card" aria-labelledby="trial-title">
      <h2 id="trial-title">{t('UiTrial')}</h2>
      <p role="status">
        {trial ? (
          <>{t('WebTrialOpen')} <code>{trial.id}</code> · {t('WebTrialDdlSafe')} {trial.ddlRollbackSafe ? t('WebYes') : t('WebNo')}</>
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
    </section>
  );
}
