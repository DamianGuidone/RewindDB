import { useEffect, useReducer, useState } from 'react';
import { emptyConnectionValue, type ConnectionValue } from '@rewinddb/db-connection-panel';
import '@rewinddb/db-connection-panel/styles.css';
import {
  ApiError,
  api,
  connectionFromValue,
  type Engine,
  type ExecutionResult,
  type Health,
  type Profile,
  type Project,
  type Source,
} from './api/client';
import { AiPanel } from './components/AiPanel';
import { ConnectionFields } from './components/ConnectionFields';
import { ExecutionPanel } from './components/ExecutionPanel';
import { PlanPanel } from './components/PlanPanel';
import { PreviewPanel } from './components/PreviewPanel';
import { ResultsPanel } from './components/ResultsPanel';
import { SourcePanel } from './components/SourcePanel';
import { SqlEditor } from './components/SqlEditor';
import { TrialPanel } from './components/TrialPanel';
import { errorMessage, useAsync } from './hooks/useAsync';
import { appReducer, initialState, steps } from './state/appState';

interface Catalog {
  health: Health;
  engines: Engine[];
  sources: Source[];
  profiles: Profile[];
  projects: Project[];
}

/** Composition root: orquesta pantallas y estado; no contiene reglas de negocio. */
export default function App() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [connection, setConnection] = useState<ConnectionValue>(emptyConnectionValue);
  const [workspace, dispatch] = useReducer(appReducer, initialState);
  const [lastExecution, setLastExecution] = useState<ExecutionResult | null>(null);
  const [editorOverride, setEditorOverride] = useState<string | null>(null);
  const [showDiff, setShowDiff] = useState(true);
  const load = useAsync(async () => {
    const [health, engines, sources, profiles, projects] = await Promise.all([
      api.health(), api.engines(), api.sources(), api.profiles(), api.projects(),
    ]);
    return { health, engines, sources, profiles, projects };
  });

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    load.run()
      .then((result) => {
        if (!controller.signal.aborted) setCatalog(result);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof ApiError ? cause.message : errorMessage(cause));
        }
      });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    const selected = workspace.selectedScript;
    if (!selected) return;
    const controller = new AbortController();
    (async () => {
      try {
        const script = await api.scriptContent(selected.path);
        const rollback = selected.rollbackPath
          ? await api.scriptContent(selected.rollbackPath)
          : null;
        if (!controller.signal.aborted) {
          dispatch({ type: 'content', script, rollback });
          setEditorOverride(script.content);
        }
      } catch (cause: unknown) {
        if (!controller.signal.aborted) setError(errorMessage(cause));
      }
    })();
    return () => controller.abort();
  }, [workspace.selectedScript?.path]);

  const engine = catalog?.engines.find((item) => item.id === connection.providerId);
  const context = {
    connection: connectionFromValue(connection),
    scriptsFolder: workspace.scriptsFolder,
    rollbackFolder: workspace.rollbackFolder,
  };
  const editorValue = editorOverride ?? workspace.scriptContent;

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <h1>RewindDB</h1>
          <p className="tagline">Aplicador seguro de scripts multi-motor</p>
        </div>
        <span className="badge">GUI web · UC-03 Fase 4</span>
      </header>

      <main className="content">
        {error && (
          <div className="error" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => setAttempt((value) => value + 1)}>Reintentar</button>
          </div>
        )}
        {!catalog && !error && (
          <p className="status" role="status">Cargando catálogo…</p>
        )}

        {catalog && (
          <>
            <section className="card summary">
              <h2>Estado del servicio</h2>
              <p>
                <strong>{catalog.health.status}</strong> · {String(catalog.health.engines)} motores ·{' '}
                {String(catalog.health.sources)} orígenes
              </p>
            </section>

            <nav className="steps" aria-label="Pasos del flujo">
              {steps.map((step) => (
                <button
                  key={step.id}
                  type="button"
                  aria-current={workspace.step === step.id ? 'step' : undefined}
                  onClick={() => dispatch({ type: 'step', step: step.id })}
                >
                  {step.label}
                </button>
              ))}
            </nav>

            <div className="workspace">
              {workspace.step === 'origen' && (
                <SourcePanel
                  sources={catalog.sources}
                  onFolder={(folder) =>
                    dispatch({
                      type: 'folders',
                      scripts: folder,
                      rollback: workspace.rollbackFolder,
                      source: folder,
                    })}
                />
              )}

              {workspace.step === 'plan' && (
                <PlanPanel
                  scriptsFolder={workspace.scriptsFolder}
                  rollbackFolder={workspace.rollbackFolder}
                  plan={workspace.plan}
                  selectedPath={workspace.scriptPath}
                  onFolders={(scripts, rollback) => dispatch({ type: 'folders', scripts, rollback })}
                  onPlan={(plan) => {
                    dispatch({ type: 'plan', plan });
                    setEditorOverride(null);
                  }}
                  onSelect={(script) => dispatch({ type: 'script', script })}
                />
              )}

              {workspace.step === 'conexion' && (
                <ConnectionFields
                  engines={catalog.engines}
                  profiles={catalog.profiles}
                  projects={catalog.projects}
                  value={connection}
                  onChange={setConnection}
                  onProject={(project) =>
                    dispatch({
                      type: 'folders',
                      scripts: project.scriptsFolder,
                      rollback: project.rollbackFolder,
                    })}
                />
              )}

              {workspace.step === 'editor' && (
                <section className="card" aria-labelledby="editor-title">
                  <h2 id="editor-title">Editor de scripts</h2>
                  {workspace.selectedScript ? (
                    <>
                      <p role="status">
                        <code>{workspace.selectedScript.path}</code>
                        {engine ? ` · motor ${engine.displayName}` : ''}
                      </p>
                      <label className="check">
                        <input type="checkbox" checked={showDiff} onChange={(event) => setShowDiff(event.target.checked)} />
                        Mostrar diff contra el rollback
                      </label>
                      <SqlEditor
                        label="Script seleccionado"
                        value={editorValue}
                        original={showDiff ? workspace.rollbackContent || undefined : undefined}
                        keywords={engine?.keywords ?? []}
                        onChange={setEditorOverride}
                      />
                    </>
                  ) : (
                    <p role="status">Seleccione un script en el paso 2 (Plan) para editarlo.</p>
                  )}
                </section>
              )}

              {workspace.step === 'ejecucion' && (
                <>
                  <PreviewPanel
                    context={context}
                    disabled={!workspace.scriptsFolder || !connection.providerId}
                  />
                  <ExecutionPanel
                    context={context}
                    disabled={!workspace.scriptsFolder || !connection.providerId}
                    onResult={setLastExecution}
                  />
                  <AiPanel
                    scriptPath={workspace.scriptPath}
                    providerId={connection.providerId}
                    onInsert={(sql) => {
                      setEditorOverride(sql);
                      dispatch({ type: 'step', step: 'editor' });
                    }}
                  />
                  {lastExecution && (
                    <ResultsPanel
                      title="Última ejecución"
                      status={`${lastExecution.success ? 'Correcto' : 'Con errores'} · ${String(lastExecution.executed)} ejecutados`}
                      messages={lastExecution.messages}
                    />
                  )}
                </>
              )}

              {workspace.step === 'prueba' && (
                <TrialPanel
                  connection={context.connection}
                  script={editorValue}
                  providerId={connection.providerId}
                />
              )}
            </div>
          </>
        )}

        <p className="note">
          Avalonia sigue disponible hasta lograr paridad funcional y decidir su retiro (UC-03, Fase 6).
        </p>
      </main>
    </div>
  );
}
