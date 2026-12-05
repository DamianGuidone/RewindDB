import { useState } from 'react';
import { api, type ExecutionResult } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import type { ExecutionContext } from './PreviewPanel';
import { ResultsPanel } from './ResultsPanel';

type PendingAction = 'apply' | 'rollback' | 'undo' | null;

export interface ExecutionPanelProps {
  context: ExecutionContext;
  disabled?: boolean;
  onResult?: (result: ExecutionResult) => void;
}

/** Apply, rollback y undo. Requiere una segunda confirmación explícita. */
export function ExecutionPanel({ context, disabled, onResult }: ExecutionPanelProps) {
  const [pending, setPending] = useState<PendingAction>(null);
  const [journalKey, setJournalKey] = useState('');
  const [commitPerScript, setCommitPerScript] = useState(true);
  const [stopOnFirstError, setStopOnFirstError] = useState(false);
  const [rollbackOnFailure, setRollbackOnFailure] = useState(true);
  const run = useAsync(async (action: Exclude<PendingAction, null>) => {
    const common = {
      connection: context.connection,
      scriptsFolder: context.scriptsFolder,
      rollbackFolder: context.rollbackFolder || null,
    };
    switch (action) {
      case 'apply':
        return api.apply({
          ...common,
          options: { commitPerScript, stopOnFirstError, rollbackSuccessfulOnFailure: rollbackOnFailure, dryRun: false },
        });
      case 'rollback':
        return api.rollback(common);
      case 'undo':
        return api.undo({ ...common, journalKey });
    }
  });

  async function confirm() {
    if (!pending) return;
    const action = pending;
    try {
      const result = await run.run(action);
      onResult?.(result);
      setPending(null);
    } catch {
      // useAsync ya expone el mensaje en run.error
    }
  }

  const result: ExecutionResult | null = run.data;

  return (
    <section className="card" aria-labelledby="execution-title">
      <h2 id="execution-title">Ejecución</h2>
      <fieldset className="stack">
        <legend>Opciones de apply</legend>
        <label><input type="checkbox" checked={commitPerScript} onChange={(e) => setCommitPerScript(e.target.checked)} /> Confirmar por script</label>
        <label><input type="checkbox" checked={stopOnFirstError} onChange={(e) => setStopOnFirstError(e.target.checked)} /> Detener ante el primer error</label>
        <label><input type="checkbox" checked={rollbackOnFailure} onChange={(e) => setRollbackOnFailure(e.target.checked)} /> Revertir lo aplicado si falla</label>
      </fieldset>
      <label>
        Clave del journal (para deshacer un script ya aplicado)
        <input aria-label="Clave del journal" value={journalKey} onChange={(e) => setJournalKey(e.target.value)} />
      </label>
      <div className="toolbar">
        <button type="button" onClick={() => setPending('apply')} disabled={disabled || run.loading}>Aplicar plan…</button>
        <button type="button" onClick={() => setPending('rollback')} disabled={disabled || run.loading}>Ejecutar rollback…</button>
        <button type="button" onClick={() => setPending('undo')} disabled={disabled || run.loading || !journalKey.trim()}>Deshacer…</button>
      </div>

      {pending && (
        <div className="confirm" role="group" aria-label="Confirmación de ejecución">
          <p>Confirma <strong>{pending === 'apply' ? 'aplicar el plan' : pending === 'rollback' ? 'ejecutar los rollbacks' : 'deshacer el script'}</strong>. Esta acción escribe en la base de datos.</p>
          <button type="button" className="primary" onClick={confirm} disabled={run.loading}>{run.loading ? 'Ejecutando…' : `Confirmar ${pending}`}</button>
          <button type="button" onClick={() => setPending(null)} disabled={run.loading}>Cancelar</button>
        </div>
      )}

      {run.error && <p role="alert" className="error-text">{run.error}</p>}
      {result && (
        <ResultsPanel
          title="Resultado"
          status={`${result.success ? 'Correcto' : 'Con errores'} · ejecutados ${String(result.executed)}, errores ${String(result.errors)}, ${String(result.elapsedSeconds)} s`}
          messages={result.messages}
        />
      )}
    </section>
  );
}
