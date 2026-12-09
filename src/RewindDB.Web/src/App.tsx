import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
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
  type ObjectDefinition,
  type Profile,
  type Project,
  type Script,
  type Source,
} from './api/client';
import { AiPanel } from './components/AiPanel';
import { CommandPalette, type Command } from './components/CommandPalette';
import { ConnectionFields } from './components/ConnectionFields';
import { ExecutionPanel } from './components/ExecutionPanel';
import { DockView } from './components/DockView';
import { MenuBar, type MenuDefinition } from './components/MenuBar';
import { TaskBar, type TaskBarCatalogEntry, type TaskBarItem } from './components/TaskBar';
import { HistoryPanel } from './components/HistoryPanel';
import { Icon } from './components/Icons';
import { LocalFolderPanel } from './components/LocalFolderPanel';
import { AboutDialog } from './components/AboutDialog';
import { ManualDialog } from './components/ManualDialog';
import { PlanPanel } from './components/PlanPanel';
import { PreviewPanel } from './components/PreviewPanel';

import { ResultsPanel } from './components/ResultsPanel';
import { SourcePanel } from './components/SourcePanel';
import { SnippetsPanel } from './components/SnippetsPanel';
import { SqlEditor } from './components/SqlEditor';
import { TrialPanel } from './components/TrialPanel';
import { errorMessage, useAsync } from './hooks/useAsync';
import { formatSql } from './utils/formatSql';
import { Actions, DockLocation, Model, type IJsonModel } from 'flexlayout-react';
import {
  DEFAULT_TASK_BAR,
  defaultLayoutState,
  type LayoutPresetId,
} from './layout/layoutState';
import {
  defaultDockLayoutV2,
  dockFloatingTabIds,
  dockModelTabIds,
  dockTabById,
  loadDockLayoutV2,
  presetDockLayoutV2,
  saveDockLayoutV2,
  withDockModel,
  withDockTabDocked,
  withDockTabOpened,
  withDockTabToBorder,
  type DockBorderLocation,
  withLocalizedTabNames,
  type DockLayoutV2,
} from './layout/dockModel';
import { useI18n, type Culture, type ThemeId } from './i18n/I18nProvider';
import { appReducer, initialState, panels, type AppState, type PanelId } from './state/appState';
import { appendHistory, clearHistory, loadHistory, type HistoryEntry } from './state/history';

interface Catalog {
  health: Health;
  engines: Engine[];
  sources: Source[];
  profiles: Profile[];
  projects: Project[];
}

interface EditorPrefs {
  fontSize: number;
  wordWrap: boolean;
  minimap: boolean;
}

const EDITOR_FONT_SIZES = [11, 12, 13, 14, 16, 18];

function savedEditorPrefs(): EditorPrefs {
  try {
    const raw = localStorage.getItem('rewinddb.editorPrefs');
    if (!raw) return { fontSize: 13, wordWrap: false, minimap: true };
    const parsed = JSON.parse(raw) as Partial<EditorPrefs>;
    return {
      fontSize: EDITOR_FONT_SIZES.includes(parsed.fontSize ?? -1) ? parsed.fontSize! : 13,
      wordWrap: typeof parsed.wordWrap === 'boolean' ? parsed.wordWrap : false,
      minimap: typeof parsed.minimap === 'boolean' ? parsed.minimap : true,
    };
  } catch {
    return { fontSize: 13, wordWrap: false, minimap: true };
  }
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

// UC-37: el Plan dejó la barra lateral; vive en el panel de trabajo principal.
const SCRATCH_SQL = 'SELECT 1;\n';

function fileName(path: string): string {
  return path.split(/[\\/]/).pop() ?? path;
}

/** Shell tipo IDE: composition root con estado, atajos y acciones, sin reglas de negocio. */
export default function App() {
  const { t, culture, setCulture, theme, setTheme } = useI18n();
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
  // UC-30: vista Script|Rollback, comparación en 3 modos y selección del editor.
  const [editorView, setEditorView] = useState<'script' | 'rollback'>('script');
  const [diffMode, setDiffMode] = useState<'edit' | 'rollback' | 'db' | 'compare'>('edit');
  const [dbInfo, setDbInfo] = useState<ObjectDefinition | null>(null);
  const [dbBusy, setDbBusy] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [selectionSql, setSelectionSql] = useState('');
  const [selectionRun, setSelectionRun] = useState<{ sql: string; signal: number } | null>(null);
  const [debugLine, setDebugLine] = useState<number | null>(null);
  const [rollbackBusy, setRollbackBusy] = useState(false);
  const [rollbackStatus, setRollbackStatus] = useState<string | null>(null);
  const [editorPrefs, setEditorPrefs] = useState<EditorPrefs>(savedEditorPrefs);
  const loadedContentRef = useRef<string | null>(null);
  const [externalContent, setExternalContent] = useState<string | null>(null);
  const [showSaveAs, setShowSaveAs] = useState(false);
  const [saveAsName, setSaveAsName] = useState('');
  const [saveAsError, setSaveAsError] = useState<string | null>(null);
  // (sideView/bottomTab de los contenedores fijos ya no existen: la pestaña
  // activa vive en el modelo v2 de flexlayout, UC-45c.)
  const [openScripts, setOpenScripts] = useState<Script[]>([]);
  const [buffers, setBuffers] = useState<Record<string, string>>({});
  const [rollbackDrafts, setRollbackDrafts] = useState<Record<string, string>>({});
  // UC-35: orden manual del listado (drag & drop), persistido entre sesiones.
  const [planOrder, setPlanOrder] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem('rewinddb.planOrder') ?? '[]') as unknown;
      return Array.isArray(parsed) ? parsed.filter((p): p is string => typeof p === 'string') : [];
    } catch {
      return [];
    }
  });
  const [scratch, setScratch] = useState(SCRATCH_SQL);
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  // UC-45c: layout v2 (árbol flexlayout) como única fuente de layout.
  function localizeDockModel(model: IJsonModel): IJsonModel {
    return withLocalizedTabNames(model, (tabId) => {
      const definition = dockTabById(tabId);
      return definition ? t(definition.labelKey) : tabId;
    });
  }

  const [dockState, setDockState] = useState<{ v2: DockLayoutV2; model: Model }>(() => {
    const loaded = loadDockLayoutV2();
    const v2 = { ...loaded, model: localizeDockModel(loaded.model) };
    return { v2, model: Model.fromJson(v2.model) };
  });
  const presentDockTabs = dockModelTabIds(dockState.v2.model);

  /** UC-45c: ¿la pestaña está en el árbol (visible o flotante)? */
  function isTabVisible(tabId: string): boolean {
    return presentDockTabs.includes(tabId);
  }

  /** Aplica un layout v2 nuevo: reconstruye el Model, guarda y persiste. */
  function applyDockLayout(next: DockLayoutV2, rebuildModel = true) {
    const localized = { ...next, model: localizeDockModel(next.model) };
    saveDockLayoutV2(localized);
    setDockState((current) => ({
      v2: localized,
      model: rebuildModel ? Model.fromJson(localized.model, current.model) : current.model,
    }));
  }

  /**
   * Fix contenido en blanco: abrir/cerrar/seleccionar despacha acciones sobre
   * la MISMA instancia de Model (vía idiomática de flexlayout) en vez de
   * reconstruirla con Model.fromJson en cada toggle — la reconstrucción
   * reseteaba el estado medido del motor y los contenidos quedaban vacíos
   * hasta reabrir cada pestaña. El rebuild completo queda sólo para
   * presets/reset y para recrear un tabset que ya no existe.
   */
  function openDockTab(tabId: string) {
    const definition = dockTabById(tabId);
    if (!definition) return;
    const model = dockState.model;
    if (isTabVisible(tabId)) {
      model.doAction(Actions.selectTab(tabId));
      handleDockModelChange(model);
      return;
    }
    const tabSetId = `dock-${definition.defaultContainer}`;
    if (model.getNodeById(tabSetId)) {
      model.doAction(Actions.addNode(
        {
          type: 'tab',
          id: tabId,
          name: definition ? t(definition.labelKey) : tabId,
          component: tabId,
          enableFloat: true,
        },
        tabSetId,
        DockLocation.CENTER,
        -1,
        true,
      ));
      handleDockModelChange(model);
      return;
    }
    applyDockLayout(withDockTabOpened(dockState.v2, tabId));
  }

  function closeDockTab(tabId: string) {
    if (tabId === 'editor' || !isTabVisible(tabId)) return;
    const model = dockState.model;
    model.doAction(Actions.deleteTab(tabId));
    handleDockModelChange(model);
  }

  /** Cambios del propio flexlayout (splits, arrastres, cierres): persisten tal cual. */
  function handleDockModelChange(model: Model) {
    const next = withDockModel(dockState.v2, localizeDockModel(model.toJson()));
    saveDockLayoutV2(next);
    setDockState({ v2: next, model });
  }
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [manualSection, setManualSection] = useState<string | undefined>(undefined);

  function openManual(section?: string) {
    setManualSection(section);
    setManualOpen(true);
  }

  const [onboardingDismissed, setOnboardingDismissed] = useState(
    () => localStorage.getItem('rewinddb.onboardingDone') === '1',
  );
  const [firstTrialDone, setFirstTrialDone] = useState(
    () => localStorage.getItem('rewinddb.firstTrialDone') === '1',
  );

  function markFirstTrialDone() {
    if (firstTrialDone) return;
    setFirstTrialDone(true);
    localStorage.setItem('rewinddb.firstTrialDone', '1');
  }

  function dismissOnboarding() {
    setOnboardingDismissed(true);
    localStorage.setItem('rewinddb.onboardingDone', '1');
  }
  const [previewSignal, setPreviewSignal] = useState(0);
  const [trialSignal, setTrialSignal] = useState(0);
  const [applySignal, setApplySignal] = useState(0);
  const load = useAsync(async () => {
    const [health, engines, sources, profiles, projects] = await Promise.all([
      api.health(), api.engines(), api.sources(), api.profiles(), api.projects(),
    ]);
    return { health, engines, sources, profiles, projects };
  });

  useEffect(() => setApiCulture(culture), [culture]);

  useEffect(() => {
    localStorage.setItem('rewinddb.editorPrefs', JSON.stringify(editorPrefs));
  }, [editorPrefs]);

  useEffect(() => {
    localStorage.setItem('rewinddb.planOrder', JSON.stringify(planOrder));
  }, [planOrder]);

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
          loadedContentRef.current = script.content;
          const buffered = buffers[selected.path];
          const draft = rollbackDrafts[selected.path];
          setEditorOverride(buffered ?? script.content);
          setEditorDirty(buffered !== undefined && buffered !== script.content);
          setRollbackDraft(draft ?? null);
          setEditorView('script');
          setDbInfo(null);
          setDbError(null);
          setSelectionSql('');
        }
      } catch (cause: unknown) {
        if (!controller.signal.aborted) setError(errorMessage(cause));
      }
    })();
    return () => controller.abort();
  }, [workspace.selectedScript?.path]);

  const engine = catalog?.engines.find((item) => item.id === connection.providerId);

  const onboardingSteps = [
    { done: !!connection.providerId, label: t('OnboardStepEngine'), action: () => focusPanel('connection') },
    {
      done: !!workspace.selectedScript || scratch !== SCRATCH_SQL,
      label: t('OnboardStepSnippet'),
      action: () => focusPanel('snippets'),
    },
    { done: firstTrialDone, label: t('OnboardStepTrial'), action: () => openDockTab('trial') },
  ];
  const allOnboardingDone = onboardingSteps.every((step) => step.done);

  useEffect(() => {
    if (allOnboardingDone && !onboardingDismissed) {
      setOnboardingDismissed(true);
      localStorage.setItem('rewinddb.onboardingDone', '1');
    }
  }, [allOnboardingDone, onboardingDismissed]);
  const context = {
    connection: connectionFromValue(connection),
    scriptsFolder: workspace.scriptsFolder,
    rollbackFolder: workspace.rollbackFolder,
    selectedPaths: workspace.selectedPaths,
  };
  const isScratch = !workspace.selectedScript;
  const editorValue = isScratch ? scratch : editorOverride ?? workspace.scriptContent;
  const effectiveRollback = rollbackDraft ?? workspace.rollbackContent;

  /** UC-45c: aplica un preset de layout sobre el modelo v2 (barra intacta). */
  function applyLayoutPreset(presetId: LayoutPresetId) {
    applyDockLayout(presetDockLayoutV2(presetId, {
      ...defaultLayoutState(),
      taskBar: dockState.v2.taskBar,
    }));
  }

  /** UC-45c: restablece el layout v2 por defecto tras confirmar. */
  function resetLayout() {
    if (!window.confirm(t('LayoutResetConfirm'))) return;
    applyDockLayout(defaultDockLayoutV2());
  }

  /** UC-45c: alterna la pestaña del panel en el árbol (vuelve como estaba). */
  function togglePanel(id: PanelId) {
    if (id === 'editor') {
      focusPanel(id);
      return;
    }
    if (isTabVisible(id)) closeDockTab(id);
    else openDockTab(id);
  }

  /** UC-39b: catálogo completo de accesos ofrecidos para agregar. */
  const taskBarCatalog: TaskBarCatalogEntry[] = [
    ...panels
      .filter((panel) => panel.id !== 'editor')
      .map((panel) => ({ id: panel.id, labelKey: panel.labelKey, icon: panel.icon })),
    { id: 'palette', labelKey: 'WbCommands', icon: 'commands' },
    { id: 'manual', labelKey: 'ManualOpen', icon: 'manual' },
  ];

  const taskBarPresets = [
    { id: 'minimal', labelKey: 'TaskBarPresetMinimal', ids: ['plan', 'execution', 'manual'] },
    { id: 'work', labelKey: 'TaskBarPresetWork', ids: [...DEFAULT_TASK_BAR] },
    {
      id: 'full',
      labelKey: 'TaskBarPresetFull',
      ids: taskBarCatalog.map((entry) => entry.id),
    },
  ];

  function setTaskBar(ids: string[]) {
    applyDockLayout({ ...dockState.v2, taskBar: [...ids] }, false);
  }

  function taskBarItems(): TaskBarItem[] {
    return (dockState.v2.taskBar ?? []).flatMap<TaskBarItem>((id) => {
      if (id === 'palette') {
        return [{ id, labelKey: 'WbCommands', icon: 'commands' as const, onActivate: () => setPaletteOpen(true) }];
      }
      if (id === 'manual') {
        return [{ id, labelKey: 'ManualOpen', icon: 'manual' as const, onActivate: () => openManual() }];
      }
      const panel = panels.find((entry) => entry.id === id);
      if (!panel) return [];
      const active = isTabVisible(panel.id);
      return [{
        id,
        labelKey: panel.labelKey,
        icon: panel.icon,
        panelId: panel.id,
        active,
        onActivate: () => togglePanel(panel.id),
      }];
    });
  }

  /** UC-45c: abre/selecciona la pestaña del panel en el árbol (los ids coinciden). */
  function focusPanel(id: PanelId) {
    openDockTab(id);
    if (id === 'editor') {
      document.getElementById('panel-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function handleReorder(paths: string[]) {
    setPlanOrder(paths);
    const selected = new Set(
      workspace.selectedPaths
        ?? workspace.plan?.scripts.filter((script) => script.selected).map((script) => script.path)
        ?? [],
    );
    dispatch({ type: 'selection', selectedPaths: paths.filter((path) => selected.has(path)) });
  }

  function openScript(script: Script) {
    setOpenScripts((current) => current.some((item) => item.path === script.path) ? current : [...current, script]);
    dispatch({ type: 'script', script });
  }

  function closeScript(script: Script) {
    const dirty = buffers[script.path] !== undefined || rollbackDrafts[script.path] !== undefined;
    if (dirty && !window.confirm(t('WbCloseUnsaved'))) return;
    const remaining = openScripts.filter((item) => item.path !== script.path);
    setBuffers((current) => {
      const next = { ...current };
      delete next[script.path];
      return next;
    });
    setRollbackDrafts((current) => {
      const next = { ...current };
      delete next[script.path];
      return next;
    });
    setOpenScripts(remaining);
    if (workspace.selectedScript?.path === script.path) {
      dispatch({ type: 'script', script: remaining[0] ?? null });
      setEditorOverride(null);
      setRollbackDraft(null);
      setEditorDirty(false);
    }
  }

  function clearDocuments() {
    setOpenScripts([]);
    setBuffers({});
    setRollbackDrafts({});
    setEditorOverride(null);
    setRollbackDraft(null);
    setEditorDirty(false);
  }

  function insertSnippet(sql: string) {
    const addition = sql.trim();
    if (isScratch) {
      setScratch((current) => (current.trim() ? `${current.replace(/\s+$/, '')}\n${addition}\n` : `${addition}\n`));
      return;
    }
    const path = workspace.selectedScript!.path;
    const next = editorValue.trim() ? `${editorValue.replace(/\s+$/, '')}\n${addition}\n` : `${addition}\n`;
    setEditorOverride(next);
    setBuffers((current) => ({ ...current, [path]: next }));
    setEditorDirty(next !== workspace.scriptContent);
  }

  function handleScriptChange(next: string) {
    if (!workspace.selectedScript) return;
    setEditorOverride(next);
    setBuffers((current) => ({ ...current, [workspace.selectedScript!.path]: next }));
    setEditorDirty(next !== workspace.scriptContent);
  }

  function formatCurrent() {
    if (workspace.selectedScript && editorView === 'rollback') handleRollbackChange(formatSql(effectiveRollback));
    else if (workspace.selectedScript) handleScriptChange(formatSql(editorValue));
    else setScratch(formatSql(scratch));
  }

  async function saveAs() {
    setSaveAsError(null);
    if (!workspace.scriptsFolder) {
      focusPanel('files');
      return;
    }
    const base = saveAsName.trim().split(/[\\/]/).pop() ?? '';
    if (!base) return;
    const name = base.toLowerCase().endsWith('.sql') ? base : `${base}.sql`;
    const folder = workspace.scriptsFolder;
    try {
      const browse = await api.browseScripts(folder);
      if (browse.files.some((file) => file.name.toLowerCase() === name.toLowerCase())) {
        setSaveAsError(t('WbFileExists'));
        return;
      }
      const path = `${folder}\\${name}`;
      await api.saveScriptContent({ path, content: editorValue });
      setShowSaveAs(false);
      setSaveAsName('');
      setSaveStatus(t('WbSaved'));
      dispatch({
        type: 'selection',
        selectedPaths: [...(workspace.selectedPaths ?? []), path],
      });
      openScript({ order: 0, path, selected: true, rollbackPath: null, origin: 'local' });
    } catch (cause) {
      setSaveAsError(errorMessage(cause));
    }
  }

  function applyExternalContent(content: string) {
    const path = workspace.scriptPath;
    if (!path) return;
    loadedContentRef.current = content;
    dispatch({
      type: 'content',
      script: { path, content },
      rollback: workspace.selectedScript?.rollbackPath
        ? { path: workspace.selectedScript.rollbackPath, content: workspace.rollbackContent }
        : null,
    });
    setEditorOverride(content);
    setBuffers((current) => {
      const next = { ...current };
      delete next[path];
      return next;
    });
    setEditorDirty(false);
    setExternalContent(null);
  }

  // UC-21: detección de cambios externos (foco de la ventana + cada 30 s).
  useEffect(() => {
    if (!workspace.scriptPath) return;
    let alive = true;
    const check = async () => {
      const path = workspace.scriptPath;
      if (!path) return;
      try {
        const fresh = await api.scriptContent(path);
        if (!alive || loadedContentRef.current === null || fresh.content === loadedContentRef.current) return;
        if (editorDirty) setExternalContent(fresh.content);
        else applyExternalContent(fresh.content);
      } catch {
        // Se reintenta en el próximo chequeo.
      }
    };
    const onFocus = () => { void check(); };
    const timer = setInterval(() => { void check(); }, 30000);
    window.addEventListener('focus', onFocus);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace.scriptPath, editorDirty, workspace.selectedScript, workspace.rollbackContent]);

  async function refreshPlanIfLoaded() {
    if (!workspace.plan || !workspace.scriptsFolder) return;
    try {
      const plan = await api.plans({
        scriptsFolder: workspace.scriptsFolder,
        rollbackFolder: workspace.rollbackFolder,
        dryRun: true,
        selectedPaths: workspace.selectedPaths ?? undefined,
      });
      dispatch({ type: 'planRefreshed', plan });
    } catch {
      // El guardado ya fue exitoso; el plan queda como estaba.
    }
  }

  async function saveScript() {
    if (!workspace.scriptPath) return;
    try {
      await api.saveScriptContent({ path: workspace.scriptPath, content: editorValue });
      setBuffers((current) => {
        const next = { ...current };
        delete next[workspace.scriptPath!];
        return next;
      });
      setEditorDirty(false);
      loadedContentRef.current = editorValue;
      setSaveStatus(t('WbSaved'));
      await refreshPlanIfLoaded();
    } catch (cause: unknown) {
      setError(errorMessage(cause));
    }
  }

  async function saveRollback() {
    if (!workspace.scriptPath || !rollbackDraft) return;
    try {
      const content = rollbackDraft;
      await api.saveRollback({ path: workspace.scriptPath, content });
      setRollbackDrafts((current) => {
        const next = { ...current };
        delete next[workspace.scriptPath!];
        return next;
      });
      setRollbackDraft(null);
      dispatch({
        type: 'content',
        script: { path: workspace.scriptPath, content: workspace.scriptContent },
        rollback: { path: workspace.scriptPath, content },
      });
      setSaveStatus(t('WbSaved'));
      await refreshPlanIfLoaded();
    } catch (cause: unknown) {
      setError(errorMessage(cause));
    }
  }

  // UC-30: rollback autogenerado desde la BD (borrador revisable, nunca se guarda solo).
  async function generateRollbackForScript(script: Script): Promise<boolean> {
    if (!connection.providerId) {
      focusPanel('connection');
      return false;
    }
    const buffered = buffers[script.path];
    const content = buffered
      ?? (script.path === workspace.scriptPath
        ? editorValue
        : (await api.scriptContent(script.path)).content);
    const definition = await api.objectDefinition({
      connection: connectionFromValue(connection),
      script: content,
    });
    if (script.path === workspace.scriptPath) setDbInfo(definition);
    if (!definition.supported || !definition.suggestedRollbackSql) {
      setRollbackStatus(definition.detail);
      return false;
    }
    const sql = definition.suggestedRollbackSql;
    setRollbackDrafts((current) => ({ ...current, [script.path]: sql }));
    if (script.path === workspace.scriptPath) setRollbackDraft(sql);
    setRollbackStatus(null);
    return true;
  }

  async function generateMissingRollbacks() {
    const plan = workspace.plan;
    if (!plan || rollbackBusy) return;
    const selected = workspace.selectedPaths
      ?? plan.scripts.filter((script) => script.selected).map((script) => script.path);
    const targets = plan.scripts.filter(
      (script) => selected.includes(script.path) && !script.rollbackPath && !rollbackDrafts[script.path],
    );
    if (targets.length === 0) return;
    setRollbackBusy(true);
    let generated = 0;
    let failed = 0;
    try {
      for (const script of targets) {
        try {
          if (await generateRollbackForScript(script)) generated += 1;
          else failed += 1;
        } catch {
          failed += 1;
        }
      }
      setRollbackStatus(t('RollbackGenSummary', [String(generated), String(failed)]));
    } finally {
      setRollbackBusy(false);
    }
  }

  async function saveGeneratedRollbacks() {
    if (rollbackBusy) return;
    const plan = workspace.plan;
    const entries = Object.entries(rollbackDrafts).filter(
      ([path]) => plan?.scripts.some((script) => script.path === path && !script.rollbackPath),
    );
    if (entries.length === 0) return;
    setRollbackBusy(true);
    try {
      for (const [path, content] of entries) {
        await api.saveRollback({ path, content });
      }
      const currentPath = workspace.scriptPath;
      const currentSaved = currentPath ? entries.find(([path]) => path === currentPath)?.[1] : undefined;
      setRollbackDrafts((current) => {
        const next = { ...current };
        for (const [path] of entries) delete next[path];
        return next;
      });
      if (currentPath && currentSaved !== undefined) {
        setRollbackDraft(null);
        dispatch({
          type: 'content',
          script: { path: currentPath, content: workspace.scriptContent },
          rollback: { path: currentPath, content: currentSaved },
        });
      }
      setRollbackStatus(t('RollbackSavedAll', [String(entries.length)]));
      await refreshPlanIfLoaded();
    } catch (cause: unknown) {
      setError(errorMessage(cause));
    } finally {
      setRollbackBusy(false);
    }
  }

  async function compareWithDb(targetMode: 'db' | 'compare' = 'db') {
    if (!connection.providerId) {
      focusPanel('connection');
      return;
    }
    setDbBusy(true);
    setDbError(null);
    try {
      const definition = await api.objectDefinition({
        connection: connectionFromValue(connection),
        script: editorView === 'rollback' ? effectiveRollback : editorValue,
      });
      setDbInfo(definition);
      setDiffMode(targetMode);
      if (!definition.supported) setDbError(definition.detail);
    } catch (cause: unknown) {
      setDbError(errorMessage(cause));
    } finally {
      setDbBusy(false);
    }
  }

  function useDbAsRollback() {
    const sql = dbInfo?.suggestedRollbackSql;
    if (!sql || !workspace.scriptPath) return;
    setRollbackDraft(sql);
    setRollbackDrafts((current) => ({ ...current, [workspace.scriptPath!]: sql }));
    setEditorView('rollback');
    setDiffMode('edit');
  }

  function handleRollbackChange(next: string) {
    if (!workspace.scriptPath) return;
    setRollbackDraft(next);
    setRollbackDrafts((current) => ({ ...current, [workspace.scriptPath!]: next }));
  }

  function runSelection() {
    if (!selectionSql.trim()) return;
    if (!connection.providerId) {
      focusPanel('connection');
      return;
    }
    openDockTab('trial');
    setSelectionRun((previous) => ({
      sql: selectionSql,
      signal: (previous?.signal ?? 0) + 1,
    }));
  }

  function rollbackFromSelection() {
    if (!workspace.scriptPath || !selectionSql.trim()) return;
    const current = rollbackDraft ?? workspace.rollbackContent ?? '';
    const next = current.trim()
      ? `${current.replace(/\s+$/, '')}\n\n-- Agregado desde la selección\n${selectionSql.trim()}\n`
      : `${selectionSql.trim()}\n`;
    handleRollbackChange(next);
    setEditorView('rollback');
    setDiffMode('edit');
  }

  function runPreviewFromEditor() {
    if (!workspace.scriptsFolder) {
      focusPanel('files');
      return;
    }
    if (!connection.providerId) {
      focusPanel('connection');
      return;
    }
    // UC-45c: abrir la pestaña Preview en el árbol para no perder la señal.
    openDockTab('preview');
    setPreviewSignal((value) => value + 1);
  }

  function runTrialFromEditor() {
    if (!connection.providerId) {
      focusPanel('connection');
      return;
    }
    // UC-45c: abrir la pestaña de Consola en el árbol para no perder la señal.
    openDockTab('trial');
    setTrialSignal((value) => value + 1);
  }

  function runApplyFromEditor() {
    if (!workspace.scriptsFolder) {
      focusPanel('files');
      return;
    }
    if (!connection.providerId) {
      focusPanel('connection');
      return;
    }
    openDockTab('execution');
    setApplySignal((value) => value + 1);
  }

  const commands: Command[] = [
    { id: 'manual', label: t('ManualOpen'), run: () => openManual() },
    { id: 'about', label: t('AboutOpen'), run: () => setAboutOpen(true) },
    { id: 'files', label: t('WbFilesTitle'), run: () => focusPanel('files') },
    { id: 'plan', label: t('WebCalculatePlan'), run: () => focusPanel('plan') },
    { id: 'save', label: t('WbSave'), run: () => void saveScript() },
    { id: 'preview', label: t('WebAnalyzeImpact'), run: runPreviewFromEditor },
    { id: 'apply', label: t('WebApplyPlan'), run: runApplyFromEditor },
    { id: 'run-trial', label: t('WbRunTrial'), run: runTrialFromEditor },
    { id: 'console', label: t('WbConsole'), run: () => focusPanel('trial') },
    { id: 'detail', label: t('ZoneDetailTitle'), run: () => openDockTab('detail') },
    { id: 'ai', label: t('WebAiTitle'), run: () => openDockTab('ai') },
    { id: 'snippets', label: t('WbSnippetsTitle'), run: () => focusPanel('snippets') },
    { id: 'history', label: t('WbHistoryTitle'), run: () => focusPanel('history') },
    {
      id: 'language',
      label: `${t('UiLanguage')}: es / en`,
      run: () => setCulture(culture === 'es' ? 'en' : 'es'),
    },
    {
      id: 'contrast',
      label: `${t('UiTheme')}: ${theme === 'dark' ? t('ThemeDark') : theme === 'light' ? t('ThemeLight') : t('ThemeHigh')}`,
      run: () => setTheme(theme === 'dark' ? 'light' : theme === 'light' ? 'high' : 'dark'),
    },
    { id: 'format', label: t('MenuFormat'), run: formatCurrent },
    {
      id: 'save-as',
      label: t('MenuSaveAs'),
      run: () => { focusPanel('editor'); setShowSaveAs(true); },
    },
    { id: 'palette', label: t('WbCommands'), run: () => setPaletteOpen(true) },
    { id: 'preset-sequence', label: t('LayoutPresetSequence'), run: () => applyLayoutPreset('sequence') },
    { id: 'preset-writing', label: t('LayoutPresetWriting'), run: () => applyLayoutPreset('writing') },
    { id: 'preset-execution', label: t('LayoutPresetExecution'), run: () => applyLayoutPreset('execution') },
    { id: 'reset-layout', label: t('LayoutReset'), run: resetLayout },
  ];

  /** UC-42a: menús de escritorio sobre la misma fuente de comandos. */
  const menus: MenuDefinition[] = [
    {
      id: 'file',
      labelKey: 'MenuFile',
      entries: [
        { commandId: 'files' },
        { separator: true },
        { commandId: 'save', shortcut: 'Ctrl+S' },
        { commandId: 'save-as' },
      ],
    },
    {
      id: 'edit',
      labelKey: 'MenuEdit',
      entries: [{ commandId: 'format' }],
    },
    {
      id: 'view',
      labelKey: 'MenuView',
      entries: [
        { commandId: 'files', checked: isTabVisible('files'), shortcut: 'Alt+1' },
        { commandId: 'plan', checked: isTabVisible('plan'), shortcut: 'Alt+3' },
        { separator: true },
        { commandId: 'console', checked: isTabVisible('trial'), shortcut: 'Alt+7' },
        { commandId: 'snippets', checked: isTabVisible('snippets'), shortcut: 'Alt+4' },
        { commandId: 'history', checked: isTabVisible('history'), shortcut: 'Alt+8' },
        { commandId: 'detail', checked: isTabVisible('detail') },
        { commandId: 'ai', checked: isTabVisible('ai') },
        { separator: true },
        { commandId: 'preset-sequence' },
        { commandId: 'preset-writing' },
        { commandId: 'preset-execution' },
        { separator: true },
        { commandId: 'reset-layout' },
        { separator: true },
        { commandId: 'palette', shortcut: 'Ctrl+Shift+P' },
      ],
    },
    {
      id: 'run',
      labelKey: 'MenuRun',
      entries: [
        { commandId: 'preview' },
        { commandId: 'run-trial' },
        { separator: true },
        { commandId: 'apply' },
      ],
    },
    {
      id: 'tools',
      labelKey: 'MenuTools',
      entries: [
        { commandId: 'language' },
        { commandId: 'contrast' },
      ],
    },
    {
      id: 'help',
      labelKey: 'MenuHelp',
      entries: [{ commandId: 'manual' }, { separator: true }, { commandId: 'about' }],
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
      if (event.altKey && /^[1-9]$/.test(event.key)) {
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

  // UC-41b: contenidos de las pestañas lógicas, renderizados por el grupo que las contiene.
  const tabSections: Record<string, ReactNode> = {
    files: (
      <>
                    <LocalFolderPanel
                      initialFolder={workspace.scriptsFolder}
                      onOpenHelp={openManual}
                      onOpenScript={(item, folder) => {
                        dispatch({
                          type: 'folders',
                          scripts: folder,
                          rollback: '',
                          source: folder,
                          selectedPaths: [item.path],
                        });
                        openScript({
                          order: item.order,
                          path: item.path,
                          selected: true,
                          rollbackPath: item.rollbackPath,
                          origin: 'local',
                        });
                      }}
                      onUse={(folder, paths) => { clearDocuments(); dispatch({
                        type: 'folders',
                        scripts: folder,
                        rollback: '',
                        source: folder,
                        selectedPaths: paths,
                      }); }}
                    />

      </>
    ),
    sources: (
      <>
                    <SourcePanel
                      sources={catalog?.sources ?? []}
                      onOpenTokensHelp={() => openManual('tokens')}
                      onOpenHelp={openManual}
                      onFolder={(folder) => { clearDocuments(); dispatch({
                        type: 'folders',
                        scripts: folder,
                        rollback: workspace.rollbackFolder,
                        source: folder,
                      }); }}
                    />

      </>
    ),
    snippets: (
      <>
                    <SnippetsPanel
                      providerId={connection.providerId}
                      onInsert={insertSnippet}
                      onOpenHelp={openManual}
                      onSelectEngine={() => focusPanel('connection')}
                    />

      </>
    ),
    connection: (
      <>
                    <ConnectionFields
                      engines={catalog?.engines ?? []}
                      onOpenHelp={openManual}
                      profiles={catalog?.profiles ?? []}
                      projects={catalog?.projects ?? []}
                      value={connection}
                      onChange={setConnection}
                      onProfilesChange={(profiles) =>
                        setCatalog((current) => (current ? { ...current, profiles } : current))}
                      onProjectsChange={(projects) =>
                        setCatalog((current) => (current ? { ...current, projects } : current))}
                      onProject={(project) => { clearDocuments(); dispatch({
                        type: 'folders',
                        scripts: project.scriptsFolder,
                        rollback: project.rollbackFolder,
                      }); }}
                    />
                    <div className="quick-test">
                      <strong>{t('WbQuickTest')}</strong>
                      <div className="toolbar">
                        <button
                          type="button"
                          onClick={() => setConnection({ ...emptyConnectionValue, providerId: 'sqlite', server: 'localhost', database: ':memory:' })}
                        >
                          {t('WbQuickSqlite')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConnection({ ...emptyConnectionValue, providerId: 'duckdb', server: 'localhost', database: ':memory:' })}
                        >
                          {t('WbQuickDuckDb')}
                        </button>
                      </div>
                    </div>

      </>
    ),
    history: (
      <>
                    <HistoryPanel
                      entries={history}
                      connection={connectionFromValue(connection)}
                      onOpenHelp={openManual}
                      onRepeat={onRepeat}
                      onClear={() => setHistory(clearHistory())}
                    />

      </>
    ),
    execution: (
      <>
                        <ExecutionPanel
                          context={context}
                          disabled={!workspace.scriptsFolder || !connection.providerId}
                          unsaved={editorDirty}
                          onSave={() => void saveScript()}
                          onResult={onResult}
                          applySignal={applySignal}
                          onOpenHelp={openManual}
                        />
                        {lastExecution && (
                          <ResultsPanel
                            title={t('WebLastExecution')}
                            status={t('WebExecutionShort', [lastExecution.success ? t('WebSuccess') : t('WebWithErrors'), String(lastExecution.executed)])}
                            messages={lastExecution.messages}
                          />
                        )}

      </>
    ),
    plan: (
      <>
<PlanPanel
                      showHeading={false}
                      scriptsFolder={workspace.scriptsFolder}
                      rollbackFolder={workspace.rollbackFolder}
                      plan={workspace.plan}
                      selectedPath={workspace.scriptPath}
                      selectedPaths={workspace.selectedPaths}
                      onFolders={(scripts, rollback) => { clearDocuments(); dispatch({ type: 'folders', scripts, rollback }); }}
                      onPlan={(plan) => {
                        dispatch({ type: 'plan', plan });
                        setEditorOverride(null);
                      }}
                      onSelect={openScript}
                      onSelectPaths={(paths) => dispatch({ type: 'selection', selectedPaths: paths })}
                      onOpenHelp={openManual}
                      orderPaths={planOrder}
                      onReorder={handleReorder}
                      onGenerateRollback={connection.providerId ? (script) => {
                        setRollbackBusy(true);
                        void generateRollbackForScript(script)
                          .then((generated) => { if (generated) openScript(script); })
                          .catch((cause: unknown) => setRollbackStatus(errorMessage(cause)))
                          .finally(() => setRollbackBusy(false));
                      } : undefined}
                      onGenerateMissing={connection.providerId ? () => void generateMissingRollbacks() : undefined}
                      onSaveGenerated={() => void saveGeneratedRollbacks()}
                      generatedPaths={Object.keys(rollbackDrafts)}
                      rollbackBusy={rollbackBusy}
                      onToggle={(path) => {
                        const current = workspace.selectedPaths ?? workspace.plan?.scripts.map((s) => s.path) ?? [];
                        dispatch({
                          type: 'selection',
                          selectedPaths: current.includes(path)
                            ? current.filter((item) => item !== path)
                            : [...current, path],
                        });
                      }}
                    />
      </>
    ),
    detail: (
      <>
<div className="zone-detail">
                {workspace.selectedScript ? (
                  <>
                    <p><strong>{t('ZoneDetailPath')}:</strong> <code>{workspace.selectedScript.path}</code></p>
                    <p><strong>{t('ZoneDetailRollback')}:</strong> {workspace.selectedScript.rollbackPath ?? t('WebNone')}</p>
                    <p><strong>{t('ZoneDetailSaved')}:</strong> {editorDirty ? t('ZoneDetailUnsaved') : t('ZoneDetailSaved')}</p>
                    {engine && <p><strong>{t('WebEngineInline')}:</strong> {engine.displayName}</p>}
                  </>
                ) : (
                  <p className="note">{t('ZoneDetailNone')}</p>
                )}
              </div>
      </>
    ),
    preview: (
      <>
<PreviewPanel context={context} disabled={!workspace.scriptsFolder || !connection.providerId} runSignal={previewSignal} onOpenHelp={openManual} />
      </>
    ),
    ai: (
      <>
<AiPanel
                    scriptPath={workspace.scriptPath}
                    providerId={connection.providerId}
                    onInsert={(sql) => {
                      setRollbackDraft(sql);
                      if (workspace.scriptPath) {
                        setRollbackDrafts((current) => ({ ...current, [workspace.scriptPath!]: sql }));
                      }
                    }}
                  />
      </>
    ),
    trial: (
      <>
<p className="note">{t('WbConsoleHint')}</p>
                <TrialPanel
                  connection={context.connection}
                  script={editorValue}
                  providerId={connection.providerId}
                  runSignal={trialSignal}
                  runSelection={selectionRun}
                  onOpenHelp={openManual}
                  onExecuted={markFirstTrialDone}
                  onDebugLine={setDebugLine}
                />
      </>
    ),
    editor: (
      <>
<div className="editor-view">
                {!onboardingDismissed && (
                  <section className="card onboarding" aria-label={t('OnboardTitle')}>
                    <div className="panel-title-row">
                      <h3>{t('OnboardTitle')}</h3>
                      <button type="button" className="link" onClick={dismissOnboarding}>
                        {t('OnboardHide')}
                      </button>
                    </div>
                    <ol>
                      {onboardingSteps.map((step) => (
                        <li key={step.label}>
                          <button type="button" className="link" onClick={step.action}>
                            {step.label}
                          </button>{' '}
                          <span className="note">{step.done ? t('OnboardDone') : t('OnboardPending')}</span>
                        </li>
                      ))}
                    </ol>
                  </section>
                )}
                <section className="editor-shell" id="panel-editor" aria-label={t('WbEditorTitle')}>
                  <div className="editor-tabs" role="tablist" aria-label={t('WbEditorTabs')}>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={isScratch}
                      onClick={() => {
                        dispatch({ type: 'script', script: null });
                        setEditorOverride(null);
                        setRollbackDraft(null);
                        setEditorDirty(false);
                        setSelectionSql('');
                      }}
                    >
                      <Icon name="editor" />
                      {t('WbScratchTitle')}
                    </button>
                    {openScripts.map((script) => {
                      const dirty = buffers[script.path] !== undefined || rollbackDrafts[script.path] !== undefined;
                      return (
                        <div
                          key={script.path}
                          className="editor-tab"
                          data-active={workspace.selectedScript?.path === script.path || undefined}
                        >
                          <button type="button" role="tab" aria-selected={workspace.selectedScript?.path === script.path} onClick={() => openScript(script)}>
                            {dirty && <span className="dirty-dot" aria-hidden="true" />}
                            {fileName(script.path)}
                          </button>
                          <button
                            type="button"
                            aria-label={`${t('WbCloseTab')}: ${fileName(script.path)}`}
                            onClick={() => closeScript(script)}
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <div className="toolbar editor-actions">
                    <button type="button" className="action-button" onClick={() => void saveScript()} disabled={!workspace.scriptPath || !editorDirty}>
                      <Icon name="save" />
                      {t('WbSave')}
                    </button>
                    <button type="button" className="action-button" onClick={() => void saveRollback()} disabled={!workspace.scriptPath || !rollbackDraft}>
                      <span className="action-icon-pair"><Icon name="save" /><Icon name="undo" /></span>
                      {t('WbSaveRollback')}
                    </button>
                    <button
                      type="button"
                      className="action-button"
                      onClick={runPreviewFromEditor}
                      title={!workspace.scriptsFolder ? t('WbSelectFolderAction') : !connection.providerId ? t('WbSelectEngine') : undefined}
                    >
                      <Icon name="search" />
                      {t('WebAnalyzeImpact')}
                    </button>
                    <button
                      type="button"
                      className="action-button primary"
                      onClick={runTrialFromEditor}
                      disabled={!editorValue.trim()}
                      title={!connection.providerId ? t('WbSelectEngine') : undefined}
                    >
                      <Icon name="trial" />
                      {t('WbRunTrial')}
                    </button>
                    <button
                      type="button"
                      className="action-button"
                      onClick={runSelection}
                      disabled={!selectionSql.trim() || !connection.providerId}
                      title={!connection.providerId ? t('WbSelectEngine') : undefined}
                    >
                      <Icon name="execution" />
                      {t('RunSelection')}
                    </button>
                    <button
                      type="button"
                      className="action-button"
                      onClick={runApplyFromEditor}
                      title={!workspace.scriptsFolder ? t('WbSelectFolderAction') : !connection.providerId ? t('WbSelectEngine') : undefined}
                    >
                      <Icon name="execution" />
                      {t('WebApplyPlan')}
                    </button>
                    <button
                      type="button"
                      className="action-button"
                      onClick={formatCurrent}
                      disabled={!editorValue.trim()}
                    >
                      <Icon name="editor" />
                      {t('WbFormatSql')}
                    </button>
                    <button
                      type="button"
                      className="action-button"
                      aria-expanded={showSaveAs}
                      onClick={() => { setShowSaveAs((current) => !current); setSaveAsError(null); }}
                    >
                      <Icon name="save" />
                      {t('WbSaveAs')}
                    </button>
                    {editorDirty && <span role="status">{t('WbUnsaved')}</span>}
                  </div>
                  {showSaveAs && (
                    <div className="toolbar">
                      <label>
                        {t('WbSaveAsName')}
                        <input
                          aria-label={t('WbSaveAsName')}
                          value={saveAsName}
                          placeholder="mi_script"
                          onChange={(event) => setSaveAsName(event.target.value)}
                        />
                      </label>
                      <button
                        type="button"
                        className="action-button primary"
                        disabled={!saveAsName.trim()}
                        onClick={() => void saveAs()}
                      >
                        <Icon name="save" />
                        {t('WbSave')}
                      </button>
                      {saveAsError && <span role="alert" className="error-text">{saveAsError}</span>}
                    </div>
                  )}
                  {externalContent !== null && (
                    <p role="alert" className="confirm">
                      {t('WbExternalChanged')}{' '}
                      <button type="button" className="link" onClick={() => applyExternalContent(externalContent)}>
                        {t('WbReloadFile')}
                      </button>{' '}
                      <button
                        type="button"
                        className="link"
                        onClick={() => {
                          loadedContentRef.current = externalContent;
                          setExternalContent(null);
                        }}
                      >
                        {t('WbKeepMine')}
                      </button>
                    </p>
                  )}
                  <div className="toolbar editor-prefs">
                    <label>
                      {t('WbEditorFontSize')}
                      <select
                        aria-label={t('WbEditorFontSize')}
                        value={editorPrefs.fontSize}
                        onChange={(event) =>
                          setEditorPrefs((current) => ({ ...current, fontSize: Number(event.target.value) }))}
                      >
                        {EDITOR_FONT_SIZES.map((size) => (
                          <option key={size} value={size}>{size}</option>
                        ))}
                      </select>
                    </label>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={editorPrefs.wordWrap}
                        onChange={(event) =>
                          setEditorPrefs((current) => ({ ...current, wordWrap: event.target.checked }))}
                      />
                      {t('WbWordWrap')}
                    </label>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={editorPrefs.minimap}
                        onChange={(event) =>
                          setEditorPrefs((current) => ({ ...current, minimap: event.target.checked }))}
                      />
                      {t('WbMinimap')}
                    </label>
                  </div>
                  {workspace.selectedScript ? (
                    <>
                      <p role="status" className="editor-path">
                        <code>{workspace.selectedScript.path}</code>
                        {engine ? ` · ${t('WebEngineInline')} ${engine.displayName}` : ''}
                      </p>
                      <div className="toolbar editor-compare">
                        <label>
                          {t('EditorView')}{' '}
                          <select
                            aria-label={t('EditorView')}
                            value={editorView}
                            onChange={(event) => {
                              setEditorView(event.target.value as 'script' | 'rollback');
                              setDiffMode('edit');
                              setSelectionSql('');
                            }}
                          >
                            <option value="script">{t('EditorViewScript')}</option>
                            <option value="rollback">{t('EditorViewRollback')}</option>
                          </select>
                        </label>
                        {editorView === 'script' && (
                          <>
                            <span role="radiogroup" aria-label={t('DiffMode')} className="diff-mode">
                              {(['edit', 'rollback', 'db', 'compare'] as const).map((mode) => (
                                <label key={mode} className="check">
                                  <input
                                    type="radio"
                                    name="diff-mode"
                                    checked={diffMode === mode}
                                    onChange={() => {
                                      setDiffMode(mode);
                                      if ((mode === 'db' || mode === 'compare') && !dbInfo) {
                                        void compareWithDb(mode);
                                      }
                                    }}
                                  />
                                  {mode === 'edit'
                                    ? t('DiffEdit')
                                    : mode === 'rollback'
                                      ? t('DiffRollback')
                                      : mode === 'db'
                                        ? t('DiffDb')
                                        : t('DiffCompare')}
                                </label>
                              ))}
                            </span>
                            <button type="button" className="action-button" onClick={() => void compareWithDb(diffMode === 'compare' ? 'compare' : 'db')} disabled={dbBusy}>
                              <Icon name="search" />
                              {dbBusy ? t('PlanGenerating') : t('CompareDb')}
                            </button>
                            {dbInfo?.suggestedRollbackSql && (
                              <button type="button" className="action-button" onClick={useDbAsRollback}>
                                <Icon name="undo" />
                                {t('UseDbAsRollback')}
                              </button>
                            )}
                            {selectionSql.trim() && (
                              <button type="button" className="action-button" onClick={rollbackFromSelection}>
                                <Icon name="undo" />
                                {t('SelectionRollback')}
                              </button>
                            )}
                          </>
                        )}
                      </div>
                      {editorView === 'script' && diffMode === 'rollback' && !effectiveRollback && (
                        <p className="note">{t('DiffNoRollback')}</p>
                      )}
                      {editorView === 'script' && diffMode === 'db' && dbInfo?.supported && (
                        <p role="status" className="note">
                          {dbInfo.exists
                            ? t('DbObjectExists', [dbInfo.objectName ?? ''])
                            : t('DbObjectNew', [dbInfo.objectName ?? ''])}
                        </p>
                      )}
                      {editorView === 'script' && diffMode === 'compare' && dbInfo?.supported && (
                        <p role="status" className="note">
                          {t('DiffCompareNote', [dbInfo.objectName ?? ''])}
                        </p>
                      )}
                      {dbError && editorView === 'script' && (
                        <p role="alert" className="error-text">{dbError}</p>
                      )}
                      {rollbackStatus && <p role="status" className="note">{rollbackStatus}</p>}
                      <SqlEditor
                        label={editorView === 'rollback' || diffMode === 'compare' ? t('RollbackEditorLabel') : t('WebScriptEditorLabel')}
                        value={editorView === 'rollback' || diffMode === 'compare' ? effectiveRollback : editorValue}
                        original={editorView === 'script'
                          ? diffMode === 'rollback'
                            ? effectiveRollback || undefined
                            : diffMode === 'db' || diffMode === 'compare'
                              ? (dbInfo ? dbInfo.definitionSql ?? '' : undefined)
                              : undefined
                          : undefined}
                        keywords={engine?.keywords ?? []}
                        fontSize={editorPrefs.fontSize}
                        wordWrap={editorPrefs.wordWrap}
                        minimap={editorPrefs.minimap}
                        onChange={editorView === 'rollback' || diffMode === 'compare' ? handleRollbackChange : handleScriptChange}
                        onSelectionChange={setSelectionSql}
                        currentLine={editorView === 'script' ? debugLine : null}
                      />
                    </>
                  ) : (
                    <>
                      <p role="status">{t('WbScratchHint')}</p>
                      <SqlEditor
                        label={t('WebScriptEditorLabel')}
                        value={scratch}
                        keywords={engine?.keywords ?? []}
                        fontSize={editorPrefs.fontSize}
                        wordWrap={editorPrefs.wordWrap}
                        minimap={editorPrefs.minimap}
                        onChange={setScratch}
                        onSelectionChange={setSelectionSql}
                        currentLine={debugLine}
                      />
                    </>
                  )}
                </section></div>
      </>
    ),
  };

  return (
    <div className="ide">
      <a className="skip-link" href="#contenido">{t('WebSkipContent')}</a>
      {/* UC-46: sin cabecera — la marca abre la fila del menú y las
          herramientas (paleta, manual, idioma, contraste) cierran a la derecha. */}
      {catalog && (
        <MenuBar
          menus={menus}
          commands={commands}
          brand={<h1 className="menu-brand-text">RewindDB</h1>}
          rightSlot={(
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
                onClick={() => openManual()}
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
              <label>
                {t('UiTheme')}
                <select
                  aria-label={t('UiTheme')}
                  value={theme}
                  onChange={(event) => setTheme(event.target.value as ThemeId)}
                >
                  <option value="dark">{t('ThemeDark')}</option>
                  <option value="light">{t('ThemeLight')}</option>
                  <option value="high">{t('ThemeHigh')}</option>
                </select>
              </label>
            </div>
          )}
        />
      )}
      {catalog && (
        <TaskBar
          items={taskBarItems()}
          catalog={taskBarCatalog}
          presets={taskBarPresets}
          onReorder={setTaskBar}
          onAdd={(id) => setTaskBar([...(dockState.v2.taskBar ?? []), id])}
          onReset={() => setTaskBar([...DEFAULT_TASK_BAR])}
        />
      )}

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
                aria-expanded={isTabVisible('files')}
                onClick={() => togglePanel('files')}
              >
                {isTabVisible('files') ? '‹' : '›'}
                <span className="tooltip" role="tooltip">{t('WbToggleSidebar')}</span>
              </button>
              {panels.map((panel) => {
                const isActive = isTabVisible(panel.id);
                return (
                  <button
                    key={panel.id}
                    type="button"
                    className="icon-button"
                    title={t(panel.labelKey)}
                    aria-label={t(panel.labelKey)}
                    aria-current={isActive ? 'true' : undefined}
                    onClick={() => focusPanel(panel.id)}
                  >
                    <Icon name={panel.icon} />
                    <span className="tooltip" role="tooltip">{t(panel.labelKey)}</span>
                  </button>
                );
              })}
              <button
                type="button"
                className="icon-button activity-bottom"
                title={t('ManualOpen')}
                aria-label={t('ManualOpen')}
                onClick={() => openManual()}
              >
                <Icon name="manual" />
                <span className="tooltip" role="tooltip">{t('ManualOpen')}</span>
              </button>
            </nav>

            <DockView
              model={dockState.model}
              contents={tabSections}
              onModelChange={handleDockModelChange}
              onMoveTabToBorder={(tabId, location: DockBorderLocation) =>
                applyDockLayout(withDockTabToBorder(dockState.v2, tabId, location))}
              onCloseTab={closeDockTab}
              floatingTabs={new Set(dockFloatingTabIds(dockState.v2.model))}
              onDockTab={(tabId) => applyDockLayout(withDockTabDocked(dockState.v2, tabId))}
            />
          </div>
        )}
      </main>

      <footer className="status-bar" aria-live="polite">
        <span className="icon-button" title={t('ManualSecurityTitle')}>
          <Icon name="shield" />
          <span className="tooltip" role="tooltip">{t('ManualSecurityTitle')}</span>
        </span>
        <span>{t('WebServiceStatus')}: <strong>{catalog?.health.status ?? '—'}</strong></span>
        {error && (
          <button
            type="button"
            className="status-link"
            aria-label={`${t('WebRetry')}: ${t('WebServiceStatus')}`}
            onClick={() => setAttempt((value) => value + 1)}
          >
            {t('WebRetry')}
          </button>
        )}
        <button type="button" className="status-link" onClick={() => focusPanel('connection')}>
          {t('WebEngine')}: {connection.providerId || '—'}
        </button>
        <button type="button" className="status-link" onClick={() => focusPanel('connection')}>
          {t('UiDatabase')}: {connection.database || '—'}
        </button>
        <button type="button" className="status-link" onClick={() => focusPanel('plan')}>
          {t('WbSelectedCount', [String(workspace.selectedPaths?.length ?? workspace.plan?.scripts.length ?? 0), String(workspace.plan?.scripts.length ?? 0)])}
        </button>
        {editorDirty && workspace.scriptPath ? (
          <button type="button" className="status-link" onClick={() => void saveScript()}>
            {t('WbUnsaved')}
          </button>
        ) : (
          <span>{editorDirty ? t('WbUnsaved') : t('WbSaved')}</span>
        )}
      </footer>

      <CommandPalette open={paletteOpen} commands={commands} onClose={() => setPaletteOpen(false)} />
      <ManualDialog
        key={manualSection ?? 'first'}
        open={manualOpen}
        initialSectionId={manualSection}
        onClose={() => setManualOpen(false)}
      />
      <AboutDialog open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
}
