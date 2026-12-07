import { useEffect, useReducer, useState, type ReactNode } from 'react';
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
import { CommandPalette, type Command } from './components/CommandPalette';
import { ConnectionFields } from './components/ConnectionFields';
import { ExecutionPanel } from './components/ExecutionPanel';
import { HistoryPanel } from './components/HistoryPanel';
import { Icon } from './components/Icons';
import { LocalFolderPanel } from './components/LocalFolderPanel';
import { ManualDialog } from './components/ManualDialog';
import { PlanPanel } from './components/PlanPanel';
import { PreviewPanel } from './components/PreviewPanel';
import { ResizeHandle } from './components/ResizeHandle';
import { ResultsPanel } from './components/ResultsPanel';
import { SourcePanel } from './components/SourcePanel';
import { SqlEditor } from './components/SqlEditor';
import { TrialPanel } from './components/TrialPanel';
import { errorMessage, useAsync } from './hooks/useAsync';
import { useI18n, type Culture } from './i18n/I18nProvider';
import { appReducer, initialState, panels, type AppState, type PanelId } from './state/appState';
import { appendHistory, clearHistory, loadHistory, type HistoryEntry } from './state/history';

interface Catalog {
  health: Health;
  engines: Engine[];
  sources: Source[];
  profiles: Profile[];
  projects: Project[];
}

interface SavedWorkspace {
  scriptsFolder: string;
  rollbackFolder: string;
  sourceFolder: string | null;
  selectedPaths: string[] | null;
  providerId: string;
  database: string;
}

function savedWorkspace(): SavedWorkspace | null {
  try {
    const raw = localStorage.getItem('rewinddb.workspace');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedWorkspace>;
    return {
      scriptsFolder: parsed.scriptsFolder ?? '',
      rollbackFolder: parsed.rollbackFolder ?? '',
      sourceFolder: parsed.sourceFolder ?? null,
      selectedPaths: parsed.selectedPaths ?? null,
      providerId: parsed.providerId ?? '',
      database: parsed.database ?? '',
    };
  } catch {
    return null;
  }
}

function restoredState(): AppState {
  const saved = savedWorkspace();
  if (!saved) return initialState;
  return {
    ...initialState,
    scriptsFolder: saved.scriptsFolder,
    rollbackFolder: saved.rollbackFolder,
    sourceFolder: saved.sourceFolder,
    selectedPaths: saved.selectedPaths,
  };
}

interface PanelProps {
  id: PanelId;
  title: string;
  active?: boolean;
  isCollapsed?: boolean;
  onFocus: (id: PanelId) => void;
  onToggle: (id: PanelId) => void;
  t: (key: string) => string;
  children: ReactNode;
}

/** Fuera de App: si se definiera dentro, cada render remontaría los paneles. */
function Panel({ id, title, active, isCollapsed, onFocus, onToggle, t, children }: PanelProps) {
  return (
    <section className="panel-slot" id={`panel-${id}`} aria-label={title}>
      <div className="panel-slot-header">
        <button
          type="button"
          className="panel-link"
          aria-current={active ? 'true' : undefined}
          onClick={() => onFocus(id)}
        >
          {title}
        </button>
        <button
          type="button"
          aria-label={`${t('WbCollapse')}: ${title}`}
          aria-expanded={!isCollapsed}
          onClick={() => onToggle(id)}
        >
          {isCollapsed ? '+' : '−'}
        </button>
      </div>
      {!isCollapsed && <div className="panel-slot-body">{children}</div>}
    </section>
  );
}

/** Shell tipo IDE: composition root con estado, atajos y acciones, sin reglas de negocio. */
export default function App() {
  const { t, culture, setCulture, highContrast, setHighContrast } = useI18n();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [connection, setConnection] = useState<ConnectionValue>(() => {
    const saved = savedWorkspace();
    return saved?.providerId
      ? { ...emptyConnectionValue, providerId: saved.providerId, database: saved.database }
      : emptyConnectionValue;
  });
  const [workspace, dispatch] = useReducer(appReducer, undefined, restoredState);
  const [lastExecution, setLastExecution] = useState<ExecutionResult | null>(null);
  const [editorOverride, setEditorOverride] = useState<string | null>(null);
  const [rollbackDraft, setRollbackDraft] = useState<string | null>(null);
  const [editorDirty, setEditorDirty] = useState(false);
  const [showDiff, setShowDiff] = useState(true);
  const [activePanel, setActivePanel] = useState<PanelId | null>(null);
  const [collapsed, setCollapsed] = useState<Partial<Record<PanelId, boolean>>>({});
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [bottomOpen, setBottomOpen] = useState(true);
  const [sidebarWidth, setSidebarWidth] = useState(280);
  const [bottomHeight, setBottomHeight] = useState(220);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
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
    localStorage.setItem('rewinddb.workspace', JSON.stringify({
      scriptsFolder: workspace.scriptsFolder,
      rollbackFolder: workspace.rollbackFolder,
      sourceFolder: workspace.sourceFolder,
      selectedPaths: workspace.selectedPaths,
      providerId: connection.providerId,
      database: connection.database,
    }));
  }, [workspace.scriptsFolder, workspace.rollbackFolder, workspace.selectedPaths, connection.providerId, connection.database]);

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
          setEditorDirty(false);
          setRollbackDraft(null);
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
    selectedPaths: workspace.selectedPaths,
  };
  const editorValue = editorOverride ?? workspace.scriptContent;
  const effectiveRollback = rollbackDraft ?? workspace.rollbackContent;

  function focusPanel(id: PanelId) {
    setActivePanel(id);
    setCollapsed((current) => ({ ...current, [id]: false }));
    document.getElementById(`panel-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function toggleCollapsed(id: PanelId) {
    setCollapsed((current) => ({ ...current, [id]: !(current[id] ?? false) }));
  }

  async function saveScript() {
    if (!workspace.scriptPath) return;
    try {
      await api.saveScriptContent({ path: workspace.scriptPath, content: editorValue });
      setEditorDirty(false);
      setSaveStatus(t('WbSaved'));
    } catch (cause: unknown) {
      setError(errorMessage(cause));
    }
  }

  async function saveRollback() {
    if (!workspace.scriptPath || !rollbackDraft) return;
    try {
      await api.saveRollback({ path: workspace.scriptPath, content: rollbackDraft });
      setRollbackDraft(null);
      setSaveStatus(t('WbSaved'));
    } catch (cause: unknown) {
      setError(errorMessage(cause));
    }
  }

  const commands: Command[] = [
    { id: 'manual', label: t('ManualOpen'), run: () => setManualOpen(true) },
    { id: 'files', label: t('WbFilesTitle'), run: () => focusPanel('files') },
    { id: 'plan', label: t('WebCalculatePlan'), run: () => focusPanel('plan') },
    { id: 'save', label: t('WbSave'), run: () => void saveScript() },
    { id: 'preview', label: t('WebAnalyzeImpact'), run: () => focusPanel('execution') },
    { id: 'apply', label: t('WebApplyPlan'), run: () => focusPanel('execution') },
    { id: 'console', label: t('WbConsole'), run: () => focusPanel('trial') },
    { id: 'history', label: t('WbHistoryTitle'), run: () => focusPanel('history') },
    {
      id: 'language',
      label: `${t('UiLanguage')}: es / en`,
      run: () => setCulture(culture === 'es' ? 'en' : 'es'),
    },
    {
      id: 'contrast',
      label: t('UiHighContrast'),
      run: () => setHighContrast(!highContrast),
    },
  ];

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'p') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        if (editorDirty) void saveScript();
        else if (rollbackDraft) void saveRollback();
        return;
      }
      if (event.altKey && /^[1-8]$/.test(event.key)) {
        const panel = panels[Number(event.key) - 1];
        if (panel) {
          event.preventDefault();
          focusPanel(panel.id);
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  function onResult(result: ExecutionResult) {
    setLastExecution(result);
    const entry: HistoryEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      at: new Date().toISOString(),
      providerId: context.connection.providerId,
      database: context.connection.database,
      scriptsFolder: workspace.scriptsFolder,
      rollbackFolder: workspace.rollbackFolder,
      selectedPaths: workspace.selectedPaths,
      executed: Number(result.executed),
      errors: Number(result.errors),
      success: result.success,
      elapsedSeconds: Number(result.elapsedSeconds),
      messages: result.messages,
    };
    setHistory(appendHistory(entry));
  }

  function onRepeat(entry: HistoryEntry) {
    dispatch({
      type: 'folders',
      scripts: entry.scriptsFolder,
      rollback: entry.rollbackFolder,
      selectedPaths: entry.selectedPaths,
    });
    setConnection((previous) => ({ ...previous, providerId: entry.providerId, database: entry.database }));
    focusPanel('plan');
  }

  const panelProps = (id: PanelId) => ({
    id,
    title: t(panels.find((panel) => panel.id === id)!.labelKey),
    active: activePanel === id,
    isCollapsed: collapsed[id] ?? false,
    onFocus: focusPanel,
    onToggle: toggleCollapsed,
    t,
  });

  return (
    <div className="ide">
      <a className="skip-link" href="#contenido">{t('WebSkipContent')}</a>
      <header className="topbar">
        <h1>RewindDB</h1>
        <div className="preferences">
          <button
            type="button"
            className="icon-button"
            title={t('WbCommands')}
            aria-label={t('WbCommands')}
            onClick={() => setPaletteOpen(true)}
          >
            <Icon name="commands" />
            <span className="tooltip" role="tooltip">{t('WbCommands')}</span>
          </button>
          <button
            type="button"
            className="icon-button"
            title={t('ManualOpen')}
            aria-label={t('ManualOpen')}
            onClick={() => setManualOpen(true)}
          >
            <Icon name="manual" />
            <span className="tooltip" role="tooltip">{t('ManualOpen')}</span>
          </button>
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
        </div>
      </header>

      <main className="ide-content" id="contenido">
        {error && (
          <div className="error" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => setAttempt((value) => value + 1)}>{t('WebRetry')}</button>
          </div>
        )}
        {saveStatus && <p role="status" aria-live="polite">{saveStatus}</p>}
        {!catalog && !error && (
          <p className="status" role="status">{t('WebLoadingCatalog')}</p>
        )}

        {catalog && (
          <div className="ide-body">
            <nav className="activity-bar" aria-label={t('WbActivityBar')}>
              <button
                type="button"
                className="icon-button"
                title={t('WbToggleSidebar')}
                aria-label={t('WbToggleSidebar')}
                aria-expanded={sidebarOpen}
                onClick={() => setSidebarOpen((open) => !open)}
              >
                {sidebarOpen ? '‹' : '›'}
                <span className="tooltip" role="tooltip">{t('WbToggleSidebar')}</span>
              </button>
              {panels.map((panel) => (
                <button
                  key={panel.id}
                  type="button"
                  className="icon-button"
                  title={t(panel.labelKey)}
                  aria-label={t(panel.labelKey)}
                  aria-current={activePanel === panel.id ? 'true' : undefined}
                  onClick={() => {
                    setSidebarOpen(true);
                    focusPanel(panel.id);
                  }}
                >
                  <Icon name={panel.icon} />
                  <span className="tooltip" role="tooltip">{t(panel.labelKey)}</span>
                </button>
              ))}
              <button
                type="button"
                className="icon-button activity-bottom"
                title={t('ManualOpen')}
                aria-label={t('ManualOpen')}
                onClick={() => setManualOpen(true)}
              >
                <Icon name="manual" />
                <span className="tooltip" role="tooltip">{t('ManualOpen')}</span>
              </button>
            </nav>

            {sidebarOpen && (
              <>
                <aside className="side-view" style={{ width: sidebarWidth }}>
                  <Panel {...panelProps('files')}>
                    <LocalFolderPanel
                      onUse={(folder, paths) => dispatch({
                        type: 'folders',
                        scripts: folder,
                        rollback: '',
                        source: folder,
                        selectedPaths: paths,
                      })}
                    />
                  </Panel>
                  <Panel {...panelProps('sources')}>
                    <SourcePanel
                      sources={catalog.sources}
                      onFolder={(folder) => dispatch({
                        type: 'folders',
                        scripts: folder,
                        rollback: workspace.rollbackFolder,
                        source: folder,
                      })}
                    />
                  </Panel>
                  <Panel {...panelProps('plan')}>
                    <PlanPanel
                      scriptsFolder={workspace.scriptsFolder}
                      rollbackFolder={workspace.rollbackFolder}
                      plan={workspace.plan}
                      selectedPath={workspace.scriptPath}
                      selectedPaths={workspace.selectedPaths}
                      onFolders={(scripts, rollback) => dispatch({ type: 'folders', scripts, rollback })}
                      onPlan={(plan) => {
                        dispatch({ type: 'plan', plan });
                        setEditorOverride(null);
                      }}
                      onSelect={(script) => dispatch({ type: 'script', script })}
                      onToggle={(path) => {
                        const current = workspace.selectedPaths ?? workspace.plan?.scripts.map((s) => s.path) ?? [];
                        dispatch({
                          type: 'folders',
                          scripts: workspace.scriptsFolder,
                          rollback: workspace.rollbackFolder,
                          selectedPaths: current.includes(path)
                            ? current.filter((item) => item !== path)
                            : [...current, path],
                        });
                      }}
                    />
                  </Panel>
                  <Panel {...panelProps('connection')}>
                    <ConnectionFields
                      engines={catalog.engines}
                      profiles={catalog.profiles}
                      projects={catalog.projects}
                      value={connection}
                      onChange={setConnection}
                      onProject={(project) => dispatch({
                        type: 'folders',
                        scripts: project.scriptsFolder,
                        rollback: project.rollbackFolder,
                      })}
                    />
                  </Panel>
                  <Panel {...panelProps('history')}>
                    <HistoryPanel
                      entries={history}
                      onRepeat={onRepeat}
                      onClear={() => setHistory(clearHistory())}
                    />
                  </Panel>
                </aside>
                <ResizeHandle
                  orientation="vertical"
                  value={sidebarWidth}
                  min={220}
                  max={560}
                  label={t('WbToggleSidebar')}
                  onChange={setSidebarWidth}
                />
              </>
            )}

            <div className="main-view">
              <div className="editor-view">
                <Panel {...panelProps('editor')}>
                  <div className="toolbar">
                    <button type="button" onClick={() => void saveScript()} disabled={!workspace.scriptPath || !editorDirty}>
                      {t('WbSave')}
                    </button>
                    <button type="button" onClick={() => void saveRollback()} disabled={!workspace.scriptPath || !rollbackDraft}>
                      {t('WbSaveRollback')}
                    </button>
                    {editorDirty && <span role="status">{t('WbUnsaved')}</span>}
                  </div>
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
                        original={showDiff ? effectiveRollback || undefined : undefined}
                        keywords={engine?.keywords ?? []}
                        onChange={(next) => {
                          setEditorOverride(next);
                          setEditorDirty(true);
                        }}
                      />
                    </>
                  ) : (
                    <p role="status">{t('WebSelectScriptHint')}</p>
                  )}
                </Panel>
              </div>

              {bottomOpen ? (
                <>
                  <ResizeHandle
                    orientation="horizontal"
                    value={bottomHeight}
                    min={160}
                    max={560}
                    label={t('WbToggleBottom')}
                    onChange={setBottomHeight}
                  />
                  <section className="bottom-view" style={{ height: bottomHeight }} aria-label={t('WbConsole')}>
                    <div className="bottom-tabs" role="tablist">
                      <button type="button" role="tab" aria-selected="true" onClick={() => focusPanel('execution')}>
                        {t('WebExecutionTitle')}
                      </button>
                      <button type="button" role="tab" aria-selected="false" onClick={() => focusPanel('trial')}>
                        {t('WbConsole')}
                      </button>
                      <button
                        type="button"
                        aria-label={t('WbToggleBottom')}
                        aria-expanded={bottomOpen}
                        onClick={() => setBottomOpen(false)}
                      >
                        ×
                      </button>
                    </div>
                    <div className="bottom-content">
                      <Panel {...panelProps('execution')}>
                        <PreviewPanel context={context} disabled={!workspace.scriptsFolder || !connection.providerId} />
                        <ExecutionPanel
                          context={context}
                          disabled={!workspace.scriptsFolder || !connection.providerId}
                          unsaved={editorDirty}
                          onSave={() => void saveScript()}
                          onResult={onResult}
                        />
                        <AiPanel
                          scriptPath={workspace.scriptPath}
                          providerId={connection.providerId}
                          onInsert={setRollbackDraft}
                        />
                        {lastExecution && (
                          <ResultsPanel
                            title={t('WebLastExecution')}
                            status={t('WebExecutionShort', [lastExecution.success ? t('WebSuccess') : t('WebWithErrors'), String(lastExecution.executed)])}
                            messages={lastExecution.messages}
                          />
                        )}
                      </Panel>
                      <Panel {...panelProps('trial')}>
                        <p className="note">{t('WbConsoleHint')}</p>
                        <TrialPanel
                          connection={context.connection}
                          script={editorValue}
                          providerId={connection.providerId}
                        />
                      </Panel>
                    </div>
                  </section>
                </>
              ) : (
                <button type="button" className="bottom-restore" onClick={() => setBottomOpen(true)}>
                  {t('WbConsole')}
                </button>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="status-bar">
        <span className="icon-button" title={t('ManualSecurityTitle')}>
          <Icon name="shield" />
          <span className="tooltip" role="tooltip">{t('ManualSecurityTitle')}</span>
        </span>
        <span>{t('WebServiceStatus')}: <strong>{catalog?.health.status ?? '—'}</strong></span>
        <span>{t('WebEngine')}: {connection.providerId || '—'}</span>
        <span>{t('UiDatabase')}: {connection.database || '—'}</span>
        <span>{t('WbSelectedCount', [String(workspace.selectedPaths?.length ?? workspace.plan?.scripts.length ?? 0), String(workspace.plan?.scripts.length ?? 0)])}</span>
        <span>{editorDirty ? t('WbUnsaved') : t('WbSaved')}</span>
      </footer>

      <CommandPalette open={paletteOpen} commands={commands} onClose={() => setPaletteOpen(false)} />
      <ManualDialog open={manualOpen} onClose={() => setManualOpen(false)} />
    </div>
  );
}
