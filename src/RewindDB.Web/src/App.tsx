import { useEffect, useReducer, useState } from 'react';
import { emptyConnectionValue, type ConnectionValue } from '@rewinddb/db-connection-panel';
import '@rewinddb/db-connection-panel/styles.css';
import {
  ApiError,
  api,
  connectionFromValue,
  setApiCulture,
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
import { useI18n, type Culture } from './i18n/I18nProvider';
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
  const { t, culture, setCulture, highContrast, setHighContrast } = useI18n();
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

  useEffect(() => setApiCulture(culture), [culture]);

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
      <a className="skip-link" href="#contenido">{t('WebSkipContent')}</a>
      <header className="topbar">
        <div>
          <h1>RewindDB</h1>
          <p className="tagline">{t('WebTagline')}</p>
        </div>
        <div className="preferences">
          <label>
            {t('UiLanguage')}
            <select
              aria-label={t('UiLanguage')}
              value={culture}
              onChange={(event) => setCulture(event.target.value as Culture)}
            >
              <option value="es">Español</option>
              <option value="en">English</option>
            </select>
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={highContrast}
              onChange={(event) => setHighContrast(event.target.checked)}
            />
            {t('UiHighContrast')}
          </label>
          <span className="badge">{t('WebBadge')}</span>
        </div>
      </header>

      <main className="content" id="contenido">
        {error && (
          <div className="error" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => setAttempt((value) => value + 1)}>{t('WebRetry')}</button>
          </div>
        )}
        {!catalog && !error && (
          <p className="status" role="status">{t('WebLoadingCatalog')}</p>
        )}

        {catalog && (
          <>
            <section className="card summary">
              <h2>{t('WebServiceStatus')}</h2>
              <p>
                <strong>{catalog.health.status}</strong> · {String(catalog.health.engines)} motores ·{' '}
                {String(catalog.health.sources)} orígenes
              </p>
            </section>

            <nav className="steps" aria-label={t('WebSteps')}>
              {steps.map((step) => (
                <button
                  key={step.id}
                  type="button"
                  aria-current={workspace.step === step.id ? 'step' : undefined}
                  onClick={() => dispatch({ type: 'step', step: step.id })}
                >
                  {t(step.labelKey)}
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
                  <h2 id="editor-title">{t('WebEditorTitle')}</h2>
                  {workspace.selectedScript ? (
                    <>
                      <p role="status">
                        <code>{workspace.selectedScript.path}</code>
                        {engine ? ` · ${t('WebEngineInline')} ${engine.displayName}` : ''}
                      </p>
                      <label className="check">
                        <input type="checkbox" checked={showDiff} onChange={(event) => setShowDiff(event.target.checked)} />
                        {t('WebShowDiff')}
                      </label>
                      <SqlEditor
                        label={t('WebScriptEditorLabel')}
                        value={editorValue}
                        original={showDiff ? workspace.rollbackContent || undefined : undefined}
                        keywords={engine?.keywords ?? []}
                        onChange={setEditorOverride}
                      />
                    </>
                  ) : (
                    <p role="status">{t('WebSelectScriptHint')}</p>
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
                      title={t('WebLastExecution')}
                      status={t('WebExecutionShort', [lastExecution.success ? t('WebSuccess') : t('WebWithErrors'), String(lastExecution.executed)])}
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
          {t('WebAvaloniaNote')}
        </p>
      </main>
    </div>
  );
}
