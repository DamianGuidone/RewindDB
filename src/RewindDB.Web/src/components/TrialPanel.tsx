import { useEffect, useState } from 'react';
import { errorMessage } from '../hooks/useAsync';
import {
  api,
  isApiErrorStatus,
  type ConnectionInput,
  type Trial,
  type TrialResult,
} from '../api/client';
import { ResultsPanel } from './ResultsPanel';

export interface TrialPanelProps {
  connection: ConnectionInput;
  script: string;
  providerId: string;
  /** Inyectable en tests; en producción se usa el valor por defecto (60 s). */
  heartbeatMs?: number;
}

/** Modo prueba: transacción explícita con TTL y heartbeat del lado de la SPA. */
export function TrialPanel({ connection, script, providerId, heartbeatMs = 60_000 }: TrialPanelProps) {
  const [trial, setTrial] = useState<Trial | null>(null);
  const [result, setResult] = useState<TrialResult | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function handleFailure(cause: unknown) {
    if (isApiErrorStatus(cause, 404)) {
      setTrial(null);
      setResult(null);
      setNotice('La prueba expiró por inactividad y fue revertida por el servidor.');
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
      setNotice(action === 'commit' ? 'Prueba confirmada.' : 'Prueba descartada: cambios revertidos.');
    }
  }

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
      <h2 id="trial-title">Modo prueba</h2>
      <p role="status">
        {trial ? (
          <>Prueba abierta: <code>{trial.id}</code> · DDL reversible: {trial.ddlRollbackSafe ? 'sí' : 'no'}</>
        ) : (
          'Sin prueba abierta.'
        )}
      </p>
      <p className="note">
        Motor de la conexión: <code>{providerId}</code>. El servidor revierte las pruebas inactivas.
      </p>
      <div className="toolbar">
        <button type="button" onClick={onBegin} disabled={busy || !!trial}>Probar (abrir transacción)</button>
        <button type="button" onClick={onExecute} disabled={busy || !trial || !script.trim()}>Ejecutar sentencias</button>
        <button type="button" onClick={() => onClose('commit')} disabled={busy || !trial}>Confirmar</button>
        <button type="button" onClick={() => onClose('rollback')} disabled={busy || !trial}>Descartar</button>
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
                <th scope="col">Sentencia</th>
                <th scope="col">Tiempo (s)</th>
                <th scope="col">Error</th>
                <th scope="col">Filas</th>
              </tr>
            </thead>
            <tbody>
              {result.statements.map((statement, index) => (
                <tr key={index}>
                  <td><code>{statement.statement}</code></td>
                  <td>{String(statement.elapsedSeconds)}</td>
                  <td>{statement.error ?? '—'}</td>
                  <td>{statement.rows ? String(statement.rows.length) : '0'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ResultsPanel title="Avisos de la prueba" messages={result.warnings} />
        </>
      )}
    </section>
  );
}
