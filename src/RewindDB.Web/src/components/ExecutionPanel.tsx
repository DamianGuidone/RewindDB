import { useI18n } from '../i18n/I18nProvider';
import { useEffect, useRef, useState } from 'react';
import { api, type ExecutionResult } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import type { ExecutionContext } from './PreviewPanel';
import { HelpButton } from './HelpButton';
import { Icon } from './Icons';
import { ResultsPanel } from './ResultsPanel';

type PendingAction = 'apply' | 'rollback' | 'undo' | null;

export interface ExecutionPanelProps {
  context: ExecutionContext;
  disabled?: boolean;
  unsaved?: boolean;
  onSave?: () => void;
  onResult?: (result: ExecutionResult) => void;
  /** Señal del editor: cada incremento deja la confirmación de apply lista. */
  applySignal?: number;
  onOpenHelp?: (sectionId: string) => void;
}

/** Apply, rollback y undo. Requiere una segunda confirmación explícita. */
export function ExecutionPanel({ context, disabled, unsaved, onSave, onResult, applySignal, onOpenHelp }: ExecutionPanelProps) {
  const { t } = useI18n();
  const [pending, setPending] = useState<PendingAction>(null);
  const [journalKey, setJournalKey] = useState('');
  const [commitPerScript, setCommitPerScript] = useState(true);
  const [stopOnFirstError, setStopOnFirstError] = useState(false);
  const [rollbackOnFailure, setRollbackOnFailure] = useState(true);
  const [dryRun, setDryRun] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [retryPaths, setRetryPaths] = useState<string[] | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const run = useAsync(async (action: Exclude<PendingAction, null>) => {
    const common = {
      connection: context.connection,
      scriptsFolder: context.scriptsFolder,
      rollbackFolder: context.rollbackFolder || null,
    };
    const signal = abortRef.current?.signal;
    switch (action) {
      case 'apply':
        return api.apply({
          ...common,
          options: { commitPerScript, stopOnFirstError, rollbackSuccessfulOnFailure: rollbackOnFailure, dryRun },
          selectedPaths: retryPaths ?? context.selectedPaths ?? undefined,
        }, signal);
      case 'rollback':
        return api.rollback(
          { ...common, selectedPaths: context.selectedPaths ?? undefined },
          signal,
        );
      case 'undo':
        return api.undo({ ...common, journalKey }, signal);
    }
  });

  const lastApplySignal = useRef(applySignal ?? 0);
  useEffect(() => {
    if (!applySignal || applySignal === lastApplySignal.current || disabled) return;
    lastApplySignal.current = applySignal;
    setPending('apply');
  }, [applySignal, disabled]);

  async function confirm() {
    if (!pending) return;
    const action = pending;
    abortRef.current = new AbortController();
    setCancelled(false);
    try {
      const result = await run.run(action);
      onResult?.(result);
      setPending(null);
      setRetryPaths(null);
    } catch {
      if (abortRef.current?.signal.aborted) setCancelled(true);
      // useAsync ya expone el mensaje en run.error (salvo cancelación, mostrada aparte)
    }
  }

  const result: ExecutionResult | null = run.data;
  const failedPaths = (result?.scripts ?? [])
    .filter((script) => script.status === 'Error' && !script.name.startsWith('rollback:'))
    .map((script) => `${context.scriptsFolder}\\${script.name}`);

  function statusText(status: string): string {
    return status === 'Success' ? t('WebSuccess')
      : status === 'Error' ? t('ExecStatusError')
      : status === 'Skipped' ? t('ExecStatusSkipped')
      : status === 'Cancelled' ? t('ExecStatusCancelled')
      : status;
  }

  function retryFailed() {
    if (failedPaths.length === 0) return;
    setRetryPaths(failedPaths);
    setPending('apply');
  }

  return (
    <section className="card" aria-labelledby="execution-title">
      <div className="panel-title-row">
        <h2 id="execution-title">{t('WebExecutionTitle')}</h2>
        <HelpButton sectionId="undo" onOpenHelp={onOpenHelp} />
      </div>
      <div className="run-summary" aria-label={t('WbRunSummary')}>
        <strong>{t('WbRunSummary')}</strong>
        <p>{t('WbSummaryScripts', [context.selectedPaths ? String(context.selectedPaths.length) : t('WbAllScripts')])}</p>
        <p>{t('WbSummaryTarget', [context.connection.providerId || '—', context.connection.database || '—'])}</p>
        <p className="note">{t('WbSummaryDryRun')} → {t('WebPreviewTitle')}</p>
      </div>
      {unsaved && (
        <div className="confirm" role="status">
          <span>{t('WbUnsaved')}</span>
          {onSave && <button type="button" className="action-button" onClick={onSave}><Icon name="save" />{t('WbSave')}</button>}
        </div>
      )}
      <fieldset className="stack">
        <legend>{t('WebApplyOptions')}</legend>
        <label className="check"><input type="checkbox" checked={commitPerScript} onChange={(e) => setCommitPerScript(e.target.checked)} /> {t('WebCommitPerScript')}</label>
        <label className="check"><input type="checkbox" checked={stopOnFirstError} onChange={(e) => setStopOnFirstError(e.target.checked)} /> {t('WebStopOnError')}</label>
        <label className="check"><input type="checkbox" checked={rollbackOnFailure} onChange={(e) => setRollbackOnFailure(e.target.checked)} /> {t('WebRollbackOnFailure')}</label>
        <label className="check"><input type="checkbox" checked={dryRun} onChange={(e) => setDryRun(e.target.checked)} /> {t('ExecDryRun')}</label>
      </fieldset>
      <label>
        {t('WebJournalKey')}
        <input aria-label={t('WebJournalKey')} value={journalKey} onChange={(e) => setJournalKey(e.target.value)} />
      </label>
      <div className="toolbar">
        <button type="button" className="action-button" onClick={() => setPending('apply')} disabled={disabled || run.loading}><Icon name="execution" />{t('WebApplyPlan')}</button>
        <button type="button" className="action-button" onClick={() => setPending('rollback')} disabled={disabled || run.loading}><Icon name="undo" />{t('WebRunRollback')}</button>
        <button type="button" className="action-button" onClick={() => setPending('undo')} disabled={disabled || run.loading || !journalKey.trim()}><Icon name="history" />{t('WebUndo')}</button>
        {run.loading && (
          <button type="button" className="action-button" onClick={() => abortRef.current?.abort()}>
            <Icon name="close" />
            {t('ExecCancelExecution')}
          </button>
        )}
      </div>

      {pending && (
        <div className="confirm" role="group" aria-label="Confirmación de ejecución">
          <p>{t('WebConfirmAction', [pending === 'apply' ? t('WebConfirmApply') : pending === 'rollback' ? t('WebConfirmRollback') : t('WebConfirmUndo')])}</p>
          <button type="button" className="action-button primary" onClick={confirm} disabled={run.loading}><Icon name="check" />{run.loading ? t('WebExecuting') : `${t('WebConfirm')} ${pending}`}</button>
          <button type="button" className="action-button" onClick={() => setPending(null)} disabled={run.loading}><Icon name="close" />{t('WebCancel')}</button>
        </div>
      )}

      {cancelled && <p role="status" className="note">{t('ExecCancelled')}</p>}
      {run.error && !cancelled && <p role="alert" className="error-text">{run.error}</p>}
      {result && (
        <>
          <ResultsPanel
            title={t('UiResult')}
            status={t('WebResultStatus', [result.success ? t('WebSuccess') : t('WebWithErrors'), String(result.executed), String(result.errors), String(result.elapsedSeconds)])}
            messages={result.messages}
          />
          {result.scripts && result.scripts.length > 0 && (
            <table className="data">
              <thead>
                <tr>
                  <th scope="col">{t('WebScript')}</th>
                  <th scope="col">{t('ExecStatusCol')}</th>
                  <th scope="col">{t('ExecMessageCol')}</th>
                </tr>
              </thead>
              <tbody>
                {result.scripts.map((script, index) => (
                  <tr key={`${script.name}-${index}`}>
                    <td><code>{script.name}</code></td>
                    <td>{statusText(script.status)}</td>
                    <td>{script.message ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {failedPaths.length > 0 && (
            <div className="toolbar">
              <button type="button" className="action-button" onClick={retryFailed} disabled={run.loading}>
                <Icon name="refresh" />
                {t('ExecRetryFailed')}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
