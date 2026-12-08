import { useI18n } from '../i18n/I18nProvider';
import { useEffect, useMemo, useRef, useState } from 'react';
import { errorMessage } from '../hooks/useAsync';
import {
  api,
  isApiErrorStatus,
  type ConnectionInput,
  type ExplainPlan,
  type Trial,
  type TrialResult,
} from '../api/client';
import { splitStatements } from '../utils/splitStatements';
import { ExecutionPlanView } from './ExecutionPlanView';
import { HelpButton } from './HelpButton';
import { Icon } from './Icons';
import { ResultsGrid, type GridCell } from './ResultsGrid';
import { ResultsPanel } from './ResultsPanel';

type TrialStatement = TrialResult['statements'][number];

function isReadOnlyUi(statement: string): boolean {
  return /^\s*(select|with)\b/i.test(statement);
}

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
  /** UC-31: línea actual de la depuración paso a paso (para resaltarla en el editor). */
  onDebugLine?: (line: number | null) => void;
}

/** Modo prueba: transacción explícita con TTL y heartbeat del lado de la SPA. */
export function TrialPanel({ connection, script, providerId, heartbeatMs = 60_000, runSignal, runSelection, onOpenHelp, onExecuted, onDebugLine }: TrialPanelProps) {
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
  // UC-31: planes por sentencia y depuración por pasos.
  const [plans, setPlans] = useState<Record<number, ExplainPlan>>({});
  const [planBusyIndex, setPlanBusyIndex] = useState<number | null>(null);
  const debugStatements = useMemo(() => splitStatements(script), [script]);
  const [debugActive, setDebugActive] = useState(false);
  const [debugIndex, setDebugIndex] = useState<number | null>(null);
  const [breakpoints, setBreakpoints] = useState<number[]>([]);
  const [debugResults, setDebugResults] = useState<TrialStatement[]>([]);
  const [debugBusy, setDebugBusy] = useState(false);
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

  async function ensureTrial(): Promise<Trial | null> {
    if (trial) return trial;
    const opened = await call(() => api.beginTrial(connection));
    if (!opened) return null;
    setTrial(opened);
    setResult(null);
    setNotice(null);
    armCountdown(opened.expiresAtUtc);
    return opened;
  }

  async function executeDebugStatement(index: number): Promise<boolean> {
    const active = await ensureTrial();
    if (!active) return false;
    const sql = debugStatements[index]?.text ?? '';
    if (!sql.trim()) return false;
    const executed = await call(() => api.executeInTrial(active.id, sql));
    if (!executed) return false;
    setDebugResults((previous) => [...previous, ...executed.statements]);
    recordHistory(sql, executed);
    renewCountdown();
    onExecuted?.();
    return true;
  }

  function startDebug() {
    setDebugActive(true);
    setDebugResults([]);
    setDebugIndex(debugStatements.length > 0 ? 0 : null);
    void ensureTrial();
  }

  async function stepDebug() {
    const index = debugIndex ?? 0;
    if (index >= debugStatements.length) return;
    setDebugBusy(true);
    try {
      if (await executeDebugStatement(index)) {
        setDebugIndex(index + 1 >= debugStatements.length ? null : index + 1);
      }
    } finally {
      setDebugBusy(false);
    }
  }

  async function continueDebug() {
    let index = debugIndex ?? 0;
    if (index >= debugStatements.length) return;
    setDebugBusy(true);
    try {
      // La sentencia actual siempre se ejecuta; luego se frena en el próximo breakpoint.
      if (await executeDebugStatement(index)) {
        index += 1;
        while (index < debugStatements.length && !breakpoints.includes(index)) {
          if (!(await executeDebugStatement(index))) break;
          index += 1;
        }
      }
      setDebugIndex(index >= debugStatements.length ? null : index);
    } finally {
      setDebugBusy(false);
    }
  }

  function stopDebug() {
    setDebugActive(false);
    setDebugIndex(null);
    setDebugResults([]);
    if (trial) void onClose('rollback');
  }

  function toggleBreakpoint(index: number) {
    setBreakpoints((previous) =>
      previous.includes(index)
        ? previous.filter((item) => item !== index)
        : [...previous, index]);
  }

  async function showPlan(index: number, statement: string) {
    setPlanBusyIndex(index);
    try {
      const plan = await api.explain({ connection, statement });
      setPlans((previous) => ({ ...previous, [index]: plan }));
    } catch (cause: unknown) {
      setPlans((previous) => ({
        ...previous,
        [index]: { supported: false, format: null, planText: null, detail: errorMessage(cause) },
      }));
    } finally {
      setPlanBusyIndex(null);
    }
  }

  useEffect(() => {
    onDebugLine?.(
      debugActive && debugIndex !== null
        ? debugStatements[debugIndex]?.startLine ?? null
        : null,
    );
  }, [debugActive, debugIndex, debugStatements, onDebugLine]);

  useEffect(() => {
    setDebugActive(false);
    setDebugIndex(null);
    setDebugResults([]);
  }, [script]);

  // UC-40b: arranca en 0 para procesar la señal pendiente si el panel monta tarde.
  const lastRunSignal = useRef(0);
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
      {debugStatements.length > 0 && (
        <section className="debug-panel" aria-label={t('DebugTitle')}>
          <h3>{t('DebugTitle')}</h3>
          <div className="toolbar">
            <button type="button" className="action-button" onClick={startDebug} disabled={busy || debugBusy || debugActive || !providerId}>
              <Icon name="trial" />
              {t('DebugStart')}
            </button>
            <button type="button" className="action-button" onClick={() => void stepDebug()} disabled={busy || debugBusy || !debugActive || debugIndex === null}>
              <Icon name="execution" />
              {t('DebugStep')}
            </button>
            <button type="button" className="action-button" onClick={() => void continueDebug()} disabled={busy || debugBusy || !debugActive || debugIndex === null}>
              <Icon name="refresh" />
              {t('DebugContinue')}
            </button>
            <button type="button" className="action-button" onClick={stopDebug} disabled={!debugActive}>
              <Icon name="close" />
              {t('DebugStop')}
            </button>
          </div>
          {debugActive && debugIndex !== null && (
            <p role="status" className="note">
              {t('DebugCurrent', [String(debugIndex + 1), String(debugStatements.length)])}
            </p>
          )}
          {debugActive && debugIndex === null && debugResults.length > 0 && (
            <p role="status" className="note">{t('DebugDone')}</p>
          )}
          <ol className="debug-list">
            {debugStatements.map((statement, index) => (
              <li
                key={index}
                data-current={index === debugIndex || undefined}
                className={index === debugIndex ? 'debug-current' : undefined}
              >
                <button
                  type="button"
                  className="link debug-breakpoint"
                  aria-pressed={breakpoints.includes(index)}
                  aria-label={t('DebugBreakpoint', [String(index + 1)])}
                  onClick={() => toggleBreakpoint(index)}
                >
                  {breakpoints.includes(index) ? '●' : '○'}
                </button>
                {index === debugIndex ? '▶ ' : ''}
                <code>{statement.text.replace(/\s+/g, ' ').slice(0, 80)}</code>
              </li>
            ))}
          </ol>
          {debugResults.map((statement, index) => (
            statement.rows ? (
              <ResultsGrid
                key={index}
                columns={statement.columns}
                rows={statement.rows as unknown as GridCell[][]}
              />
            ) : null
          ))}
        </section>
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
          {result.statements.map((statement, index) => (
            statement.rows ? (
              <figure key={`grid-${index}`} className="statement-result">
                <figcaption>{t('WebStatement')} {index + 1}</figcaption>
                <ResultsGrid
                  columns={statement.columns}
                  rows={statement.rows as unknown as GridCell[][]}
                />
                {!statement.error && isReadOnlyUi(statement.statement) && (
                  <button
                    type="button"
                    className="action-button"
                    onClick={() => void showPlan(index, statement.statement)}
                    disabled={planBusyIndex === index}
                  >
                    <Icon name="search" />
                    {t('PlanView')}
                  </button>
                )}
                {plans[index]?.supported ? (
                  <ExecutionPlanView format={plans[index].format} planText={plans[index].planText} />
                ) : plans[index] ? (
                  <p role="status" className="note">{plans[index].detail}</p>
                ) : null}
              </figure>
            ) : null
          ))}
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
