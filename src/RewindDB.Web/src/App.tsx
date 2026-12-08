import { useEffect, useReducer, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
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
import { HelpButton } from './components/HelpButton';
import { DockDropOverlay } from './components/DockDropOverlay';
import { DockPanel } from './components/DockPanel';
import { MenuBar, type MenuDefinition } from './components/MenuBar';
import { TaskBar, type TaskBarCatalogEntry, type TaskBarItem } from './components/TaskBar';
import { HistoryPanel } from './components/HistoryPanel';
import { Icon } from './components/Icons';
import { LocalFolderPanel } from './components/LocalFolderPanel';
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
import {
  loadLayoutState,
  saveLayoutState,
  withPanelState,
  withTaskBar,
  DEFAULT_TASK_BAR,
  DEFAULT_TAB_GROUP,
  bringFloatingToFront,
  defaultLayoutState,
  layoutWithPreset,
  moveTabToGroup,
  removeFromFloatingOrder,
  reorderTabInGroup,
  resetLayoutState,
  tabsOfGroup,
  type DockZone,
  type FloatingRect,
  type LayoutPresetId,
  type LayoutState,
  type TabGroupId,
  type TabId,
} from './layout/layoutState';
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
type SideViewId = 'files' | 'sources' | 'snippets' | 'connection' | 'history';
/** UC-41b: pestañas lógicas que viven en el grupo explorador o en el inferior. */
type LogicalTabId = SideViewId | 'execution';
type BottomTabId = LogicalTabId | 'trial';

const SCRATCH_SQL = 'SELECT 1;\n';
const sideViewIds: SideViewId[] = ['files', 'sources', 'snippets', 'connection', 'history'];
const logicalTabIds: LogicalTabId[] = [...sideViewIds, 'execution'];

function fileName(path: string): string {
  return path.split(/[\\/]/).pop() ?? path;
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
  const [sideView, setSideView] = useState<SideViewId>('files');
  const [bottomTab, setBottomTab] = useState<BottomTabId>('execution');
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
  // UC-38/40a: layout de escritorio persistido (plan, izquierda e inferior).
  const [layout, setLayout] = useState<LayoutState>(() => loadLayoutState());
  const planDock = layout.panels.plan;
  const [dockDrag, setDockDrag] = useState<{ panelId: string; zone: DockZone | null } | null>(null);
  // UC-41b: arrastre de pestañas (reordenar) y overlay para moverlas de grupo/zona.
  const [tabDrag, setTabDrag] = useState<{ tabId: string; targetId: string | null } | null>(null);
  const [tabMove, setTabMove] = useState<{ tabId: string; hover: DockZone | null } | null>(null);
  const suppressTabClickRef = useRef(false);
  const leftDock = layout.panels.left;
  const bottomDock = layout.panels.bottom;
  const planPanelOpen = planDock?.open ?? true;
  const sidebarOpen = leftDock?.open ?? true;
  const bottomOpen = bottomDock?.open ?? true;
  const sidebarWidth = leftDock?.width ?? 280;
  const bottomHeight = bottomDock?.height ?? 220;

  // UC-41b: grupos de pestañas según el layout (orden y destino persistidos).
  function tabGroupOf(tabId: string): TabGroupId {
    return layout.tabGroup[tabId] ?? DEFAULT_TAB_GROUP[tabId as TabId] ?? 'left';
  }
  const explorerTabs = tabsOfGroup(layout, 'left');
  const bottomTabs = tabsOfGroup(layout, 'bottom');
  const explorerActive = (explorerTabs.includes(sideView) ? sideView : explorerTabs[0]) as SideViewId;
  const bottomActive = (bottomTabs.includes(bottomTab) ? bottomTab : bottomTabs[0]) as BottomTabId;

  function isLogicalTab(id: string): id is LogicalTabId {
    return (logicalTabIds as string[]).includes(id);
  }

  /** UC-41b: ¿la pestaña lógica está visible (grupo abierto y activa)? */
  function isTabVisible(tabId: string): boolean {
    return tabGroupOf(tabId) === 'left'
      ? sidebarOpen && explorerActive === tabId
      : bottomOpen && bottomActive === tabId;
  }
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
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
    saveLayoutState(layout);
  }, [layout]);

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
    { done: firstTrialDone, label: t('OnboardStepTrial'), action: () => updateZoneDock('bottom-middle', { open: true }) },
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

  const planSelectedCount = workspace.selectedPaths?.length
    ?? workspace.plan?.scripts.filter((script) => script.selected).length
    ?? 0;

  function updatePlanDock(patch: Parameters<typeof withPanelState>[2]) {
    setLayout((current) => withPanelState(current, 'plan', patch));
  }

  /** UC-40a: apertura/tamaño de la columna izquierda e inferior desde el layout. */
  function updateLeftDock(patch: Parameters<typeof withPanelState>[2]) {
    setLayout((current) => withPanelState(current, 'left', patch));
  }

  function updateBottomDock(patch: Parameters<typeof withPanelState>[2]) {
    setLayout((current) => withPanelState(current, 'bottom', patch));
  }

  /** UC-41a: reancata un panel en otra zona (tamaño por defecto de esa zona). */
  function movePanelToZone(panelId: string, zone: DockZone) {
    const definition = panels.find((panel) => panel.id === panelId);
    const vertical = zone.startsWith('left') || zone.startsWith('right');
    setLayout((current) => {
      const currentState = current.panels[panelId] ?? defaultLayoutState().panels[panelId];
      if (!currentState) return current;
      return withPanelState(current, panelId, {
        zone,
        open: true,
        width: vertical ? definition?.defaultWidth : currentState.width,
        height: vertical ? currentState.height : definition?.defaultHeight,
      });
    });
    setDockDrag(null);
  }

  /** UC-43b: flotar trae al frente; anclar quita del orden persistido. */
  function setPanelFloating(panelId: string, rect: FloatingRect | null) {
    setLayout((current) => {
      const withRect = withPanelState(current, panelId, { floating: rect ?? undefined });
      return rect ? bringFloatingToFront(withRect, panelId) : removeFromFloatingOrder(withRect, panelId);
    });
  }

  function bringPanelToFront(panelId: string) {
    setLayout((current) => bringFloatingToFront(current, panelId));
  }

  function floatingZIndex(panelId: string): number | undefined {
    if (!layout.panels[panelId]?.floating) return undefined;
    const index = layout.floatingOrder.indexOf(panelId);
    return index >= 0 ? 35 + index : 35;
  }

  const topFloatingId = [...layout.floatingOrder].reverse()
    .find((panelId) => layout.panels[panelId]?.floating);

  /** UC-40b: zonas medio (detalle, preview/IA y consola) desde el mismo layout. */
  const leftMiddleDock = layout.panels['left-middle'];
  const rightMiddleDock = layout.panels['right-middle'];
  const bottomMiddleDock = layout.panels['bottom-middle'];

  function updateZoneDock(panelId: string, patch: Parameters<typeof withPanelState>[2]) {
    setLayout((current) => withPanelState(current, panelId, patch));
  }

  /** UC-41b: activa una pestaña lógica en su grupo actual. */
  function activateTab(tabId: string) {
    if (suppressTabClickRef.current) {
      suppressTabClickRef.current = false;
      return;
    }
    if (tabGroupOf(tabId) === 'left') setSideView(tabId as SideViewId);
    else setBottomTab(tabId as BottomTabId);
  }

  function commitTabReorder(tabId: string, groupIndex: number) {
    setLayout((current) => reorderTabInGroup(current, tabId, groupIndex));
  }

  /** UC-41b: Alt+←/→ sobre la pestaña la reordena dentro de su grupo. */
  function onTabKeyDown(event: ReactKeyboardEvent, tabId: string) {
    if (!event.altKey || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
    event.preventDefault();
    const ids = tabsOfGroup(layout, tabGroupOf(tabId));
    const index = ids.indexOf(tabId);
    const next = event.key === 'ArrowLeft' ? index - 1 : index + 1;
    if (index < 0 || next < 0 || next >= ids.length) return;
    commitTabReorder(tabId, next);
  }

  /** UC-41b: arrastre por puntero de la pestaña para reordenarla en su grupo. */
  function startTabDrag(event: ReactPointerEvent<HTMLButtonElement>, tabId: string) {
    const startX = event.clientX;
    const startY = event.clientY;
    const group = tabGroupOf(tabId);
    let activeDrag = false;
    let targetId: string | null = null;

    function onMove(next: PointerEvent) {
      if (!activeDrag) {
        if (Math.hypot(next.clientX - startX, next.clientY - startY) < 4) return;
        activeDrag = true;
      }
      const el = document.elementFromPoint(next.clientX, next.clientY) as HTMLElement | null;
      const targetEl = el?.closest?.('[data-tab-id]') as HTMLElement | null;
      const candidate = targetEl?.dataset.tabId ?? null;
      targetId = candidate && tabGroupOf(candidate) === group ? candidate : null;
      setTabDrag({ tabId, targetId });
    }

    function finish(commit: boolean) {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finishUp);
      window.removeEventListener('pointercancel', finishCancel);
      if (!activeDrag) return;
      suppressTabClickRef.current = true;
      setTabDrag(null);
      if (commit && targetId && targetId !== tabId) {
        const ids = tabsOfGroup(layout, group).filter((id) => id !== tabId);
        const index = ids.indexOf(targetId);
        if (index >= 0) commitTabReorder(tabId, index);
      }
    }

    const finishUp = () => finish(true);
    const finishCancel = () => finish(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', finishUp);
    window.addEventListener('pointercancel', finishCancel);
  }

  /**
   * UC-41b: mueve una pestaña al grupo de la zona elegida en el overlay.
   * Si ambos contenedores comparten zona (borde), la zona elige el otro grupo.
   */
  function moveTabBetweenGroups(tabId: string, zone: DockZone) {
    const leftZone = leftDock?.zone ?? 'left';
    const bottomZone = bottomDock?.zone ?? 'bottom';
    const source = tabGroupOf(tabId);
    const target: TabGroupId | undefined = leftZone === bottomZone
      ? (source === 'left' ? 'bottom' : 'left')
      : zone === leftZone
        ? 'left'
        : zone === bottomZone
          ? 'bottom'
          : undefined;
    setTabMove(null);
    if (!target || target === source) return;
    setLayout((current) => moveTabToGroup(current, tabId, target));
    if (target === 'left') {
      setSideView(tabId as SideViewId);
      updateLeftDock({ open: true });
    } else {
      setBottomTab(tabId as BottomTabId);
      updateBottomDock({ open: true });
    }
  }

  /** UC-41b: Esc cierra el overlay de mover pestaña sin cambios. */
  useEffect(() => {
    if (!tabMove) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setTabMove(null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tabMove !== null]);

  /** UC-41b: aplica un preset de layout (pestañas a defaults, barra intacta). */
  function applyLayoutPreset(presetId: LayoutPresetId) {
    setLayout((current) => layoutWithPreset(current, presetId));
    setSideView('files');
    setBottomTab('execution');
  }

  /** UC-41b: restablece el layout completo tras confirmar. */
  function resetLayout() {
    if (!window.confirm(t('LayoutResetConfirm'))) return;
    setLayout(resetLayoutState());
    setSideView('files');
    setBottomTab('execution');
  }

  /** UC-39a: alterna un panel desde la barra de tareas (vuelve como estaba). */
  function togglePanel(id: PanelId) {
    if (id === 'plan') {
      updatePlanDock({ open: !planPanelOpen });
      return;
    }
    if (isLogicalTab(id)) {
      if (isTabVisible(id)) {
        if (tabGroupOf(id) === 'left') updateLeftDock({ open: false });
        else updateBottomDock({ open: false });
      } else {
        focusPanel(id);
      }
      return;
    }
    if (id === 'trial') {
      updateZoneDock('bottom-middle', { open: !(bottomMiddleDock?.open ?? false) });
    }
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
    setLayout((current) => withTaskBar(current, ids));
  }

  function taskBarItems(): TaskBarItem[] {
    return (layout.taskBar ?? []).flatMap<TaskBarItem>((id) => {
      if (id === 'palette') {
        return [{ id, labelKey: 'WbCommands', icon: 'commands' as const, onActivate: () => setPaletteOpen(true) }];
      }
      if (id === 'manual') {
        return [{ id, labelKey: 'ManualOpen', icon: 'manual' as const, onActivate: () => openManual() }];
      }
      const panel = panels.find((entry) => entry.id === id);
      if (!panel) return [];
      const active = panel.id === 'plan'
        ? planPanelOpen
        : isLogicalTab(panel.id)
          ? isTabVisible(panel.id)
          : panel.id === 'trial'
            ? (bottomMiddleDock?.open ?? false)
            : false;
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

  /** UC-40b: abre/cierra las zonas medio desde la barra de tareas. */
  function toggleZone(panelId: string) {
    const dock = layout.panels[panelId];
    updateZoneDock(panelId, { open: !dock?.open });
  }

  function focusPanel(id: PanelId) {
    if (id === 'plan') {
      updatePlanDock({ open: true });
      return;
    }
    if (isLogicalTab(id)) {
      if (tabGroupOf(id) === 'left') {
        setSideView(id as SideViewId);
        updateLeftDock({ open: true });
      } else {
        setBottomTab(id as BottomTabId);
        updateBottomDock({ open: true });
      }
      return;
    }
    if (id === 'trial') {
      updateZoneDock('bottom-middle', { open: true });
      return;
    }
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
    updateZoneDock('bottom-middle', { open: true });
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

  function openBottom(tab: BottomTabId) {
    updateBottomDock({ open: true });
    setBottomTab(tab);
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
    // UC-40b: el Preview vive en derecha-medio; abrirla para no perder la señal.
    updateZoneDock('right-middle', { open: true });
    setPreviewSignal((value) => value + 1);
  }

  function runTrialFromEditor() {
    if (!connection.providerId) {
      focusPanel('connection');
      return;
    }
    // UC-40b: la Consola vive en bottom-middle; abrirla para no perder la señal.
    updateZoneDock('bottom-middle', { open: true });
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
    openBottom('execution');
    setApplySignal((value) => value + 1);
  }

  const commands: Command[] = [
    { id: 'manual', label: t('ManualOpen'), run: () => openManual() },
    { id: 'files', label: t('WbFilesTitle'), run: () => focusPanel('files') },
    { id: 'plan', label: t('WebCalculatePlan'), run: () => focusPanel('plan') },
    { id: 'save', label: t('WbSave'), run: () => void saveScript() },
    { id: 'preview', label: t('WebAnalyzeImpact'), run: runPreviewFromEditor },
    { id: 'apply', label: t('WebApplyPlan'), run: runApplyFromEditor },
    { id: 'run-trial', label: t('WbRunTrial'), run: runTrialFromEditor },
    { id: 'console', label: t('WbConsole'), run: () => focusPanel('trial') },
    { id: 'snippets', label: t('WbSnippetsTitle'), run: () => focusPanel('snippets') },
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
        { commandId: 'plan', checked: planPanelOpen, shortcut: 'Alt+3' },
        { separator: true },
        { commandId: 'console', checked: bottomMiddleDock?.open ?? false, shortcut: 'Alt+7' },
        { commandId: 'snippets', checked: isTabVisible('snippets'), shortcut: 'Alt+4' },
        { commandId: 'history', checked: isTabVisible('history'), shortcut: 'Alt+8' },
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
      entries: [{ commandId: 'manual' }],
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

  /** UC-41b: botón de pestaña lógica + botón para moverla a la otra zona. */
  function renderTab(tabId: string, active: boolean) {
    const panel = panels.find((entry) => entry.id === tabId);
    const label = t(panel?.labelKey ?? 'WbFilesTitle');
    return (
      <div
        key={tabId}
        data-tab-id={tabId}
        className={[
          'tab-item',
          tabDrag?.tabId === tabId ? 'dragging' : undefined,
          tabDrag?.targetId === tabId ? 'drop-before' : undefined,
        ].filter(Boolean).join(' ')}
      >
        <button
          type="button"
          role="tab"
          aria-selected={active}
          title={t('TabDragHint', [label])}
          onClick={() => activateTab(tabId)}
          onPointerDown={(event) => startTabDrag(event, tabId)}
          onKeyDown={(event) => onTabKeyDown(event, tabId)}
        >
          <Icon name={panel?.icon ?? 'files'} />
          <span>{label}</span>
        </button>
        <button
          type="button"
          className="tab-move-button"
          aria-label={t('TabMoveToZone', [label])}
          title={t('TabMoveToZone', [label])}
          onClick={() => setTabMove({ tabId, hover: null })}
        >
          ↗
        </button>
      </div>
    );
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
  };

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
      {catalog && <MenuBar menus={menus} commands={commands} />}
      {catalog && (
        <TaskBar
          items={taskBarItems()}
          catalog={taskBarCatalog}
          presets={taskBarPresets}
          onReorder={setTaskBar}
          onAdd={(id) => setTaskBar([...(layout.taskBar ?? []), id])}
          onReset={() => setTaskBar([...DEFAULT_TASK_BAR])}
        />
      )}

      {dockDrag && (
        <DockDropOverlay
          hoverZone={dockDrag.zone}
          currentZone={layout.panels[dockDrag.panelId]?.zone ?? 'right'}
          onHover={(zone) => setDockDrag((current) => (current ? { ...current, zone } : current))}
          onDrop={(zone) => movePanelToZone(dockDrag.panelId, zone)}
        />
      )}

      {tabMove && (
        <DockDropOverlay
          hoverZone={tabMove.hover}
          currentZone={tabGroupOf(tabMove.tabId) === 'left' ? (leftDock?.zone ?? 'left') : (bottomDock?.zone ?? 'bottom')}
          disabledZones={(
            ['left', 'left-middle', 'center', 'right-middle', 'right', 'bottom-middle', 'bottom'] as DockZone[]
          ).filter(
            (zone) => zone !== (leftDock?.zone ?? 'left') && zone !== (bottomDock?.zone ?? 'bottom'),
          )}
          onHover={(zone) => setTabMove((current) => (current ? { ...current, hover: zone } : current))}
          onDrop={(zone) => moveTabBetweenGroups(tabMove.tabId, zone)}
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
                aria-expanded={sidebarOpen}
                onClick={() => updateLeftDock({ open: !sidebarOpen })}
              >
                {sidebarOpen ? '‹' : '›'}
                <span className="tooltip" role="tooltip">{t('WbToggleSidebar')}</span>
              </button>
              {panels.map((panel) => {
                const isActive =
                  panel.id === 'plan'
                    ? planPanelOpen
                    : isLogicalTab(panel.id)
                      ? isTabVisible(panel.id)
                      : panel.id === 'trial'
                        ? (bottomMiddleDock?.open ?? false)
                        : false;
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

            <DockPanel
              panelId="left"
              floating={leftDock?.floating ?? null}
              zIndex={floatingZIndex('left')}
              floatingActive={topFloatingId === 'left'}
              onBringToFront={() => bringPanelToFront('left')}
              onFloatingChange={(rect) => setPanelFloating('left', rect)}
              title={t((panels.find((panel) => panel.id === explorerActive)?.labelKey ?? 'WbFilesTitle'))}
              icon={panels.find((panel) => panel.id === explorerActive)?.icon ?? 'files'}
              zone={leftDock?.zone ?? 'left'}
              open={sidebarOpen}
              pinned={leftDock?.pinned ?? true}
              width={sidebarWidth}
              defaultWidth={280}
              minWidth={220}
              maxWidth={560}
              headerExtra={<HelpButton sectionId={explorerActive === 'files' ? 'files' : explorerActive === 'sources' ? 'tokens' : explorerActive === 'snippets' ? 'snippets' : 'flow'} onOpenHelp={openManual} />}
              onOpenChange={(open) => updateLeftDock({ open })}
              onPinnedChange={(pinned) => updateLeftDock({ pinned })}
              onWidthChange={(width) => updateLeftDock({ width })}
              onZoneChange={(zone) => movePanelToZone("left", zone)}
              onDragStateChange={(dragging: boolean, hover: DockZone | null) =>
                setDockDrag(dragging ? { panelId: "left", zone: hover } : null)}
            >
                <aside className="side-view" style={{ width: '100%', height: '100%' }}>
                  <div className="side-tabs" role="tablist" aria-label={t('WbExplorer')}>
                    {explorerTabs.map((tabId) => renderTab(tabId, explorerActive === tabId))}
                  </div>
                  {explorerTabs.map((tabId) => (
                    <section
                      key={tabId}
                      className="side-tabpanel"
                      role="tabpanel"
                      id={`panel-${tabId}`}
                      aria-label={t(panels.find((panel) => panel.id === tabId)?.labelKey ?? 'WbFilesTitle')}
                      hidden={explorerActive !== tabId}
                    >
                      {tabSections[tabId]}
                    </section>
                  ))}
                  {explorerTabs.length === 0 && <p className="note">{t('TabGroupEmpty')}</p>}
                </aside>
            </DockPanel>

            <DockPanel
              panelId="left-middle"
              floating={leftMiddleDock?.floating ?? null}
              zIndex={floatingZIndex('left-middle')}
              floatingActive={topFloatingId === 'left-middle'}
              onBringToFront={() => bringPanelToFront('left-middle')}
              onFloatingChange={(rect) => setPanelFloating('left-middle', rect)}
              title={t('ZoneDetailTitle')}
              icon="editor"
              zone="left-middle"
              open={leftMiddleDock?.open ?? false}
              pinned={leftMiddleDock?.pinned ?? true}
              width={leftMiddleDock?.width}
              defaultWidth={300}
              minWidth={240}
              maxWidth={560}
              onOpenChange={(open) => updateZoneDock('left-middle', { open })}
              onPinnedChange={(pinned) => updateZoneDock('left-middle', { pinned })}
              onWidthChange={(width) => updateZoneDock('left-middle', { width })}
              onZoneChange={(zone) => movePanelToZone("left-middle", zone)}
              onDragStateChange={(dragging: boolean, hover: DockZone | null) =>
                setDockDrag(dragging ? { panelId: "left-middle", zone: hover } : null)}
            >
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
            </DockPanel>

            <div className="main-view">
              <div className="main-columns">
                <div className="main-center">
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
                      <p role="status">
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
                </section>

              <DockPanel
                panelId="bottom"
                floating={bottomDock?.floating ?? null}
                zIndex={floatingZIndex('bottom')}
                floatingActive={topFloatingId === 'bottom'}
                onBringToFront={() => bringPanelToFront('bottom')}
                onFloatingChange={(rect) => setPanelFloating('bottom', rect)}
                title={t('WbConsole')}
                icon={panels.find((panel) => panel.id === bottomActive)?.icon ?? 'execution'}
                zone={bottomDock?.zone ?? 'bottom'}
                open={bottomOpen}
                pinned={bottomDock?.pinned ?? true}
                height={bottomHeight}
                defaultHeight={220}
                minHeight={160}
                maxHeight={560}
                headerExtra={<HelpButton sectionId="undo" onOpenHelp={openManual} />}
                onOpenChange={(open) => updateBottomDock({ open })}
                onPinnedChange={(pinned) => updateBottomDock({ pinned })}
                onHeightChange={(height) => updateBottomDock({ height })}
                onZoneChange={(zone) => movePanelToZone("bottom", zone)}
                onDragStateChange={(dragging: boolean, hover: DockZone | null) =>
                  setDockDrag(dragging ? { panelId: "bottom", zone: hover } : null)}
              >
                  <section className="bottom-view" style={{ height: '100%' }} aria-label={t('WbConsole')}>
                    <div className="bottom-tabs" role="tablist" aria-label={t('WbConsole')}>
                      {bottomTabs.map((tabId) => renderTab(tabId, bottomActive === tabId))}
                      <button
                        type="button"
                        role="tab"
                        aria-selected={bottomTab === 'trial'}
                        onClick={() => toggleZone('bottom-middle')}
                      >
                        <Icon name="trial" />
                        {t('WbConsole')}
                      </button>
                      <button
                        type="button"
                        aria-label={t('WbToggleBottom')}
                        aria-expanded={bottomOpen}
                        onClick={() => updateBottomDock({ open: false })}
                      >
                        ×
                      </button>
                    </div>
                    <div className="bottom-content">
                      {bottomTabs.map((tabId) => (
                        <section
                          key={tabId}
                          role="tabpanel"
                          id={`panel-${tabId}`}
                          aria-label={t(panels.find((panel) => panel.id === tabId)?.labelKey ?? 'WbExecutionTitle')}
                          hidden={bottomActive !== tabId}
                        >
                          {tabSections[tabId]}
                        </section>
                      ))}
                      {bottomTabs.length === 0 && <p className="note">{t('TabGroupEmpty')}</p>}
                    </div>
                  </section>
              </DockPanel>
              <DockPanel
                panelId="bottom-middle"
                floating={bottomMiddleDock?.floating ?? null}
                zIndex={floatingZIndex('bottom-middle')}
                floatingActive={topFloatingId === 'bottom-middle'}
                onBringToFront={() => bringPanelToFront('bottom-middle')}
                onFloatingChange={(rect) => setPanelFloating('bottom-middle', rect)}
                title={t('WbConsole')}
                icon="trial"
                zone="bottom-middle"
                open={bottomMiddleDock?.open ?? false}
                pinned={bottomMiddleDock?.pinned ?? true}
                height={bottomMiddleDock?.height}
                defaultHeight={220}
                minHeight={160}
                maxHeight={560}
                headerExtra={<HelpButton sectionId="first" onOpenHelp={openManual} />}
                onOpenChange={(open) => updateZoneDock('bottom-middle', { open })}
                onPinnedChange={(pinned) => updateZoneDock('bottom-middle', { pinned })}
                onHeightChange={(height) => updateZoneDock('bottom-middle', { height })}
                onZoneChange={(zone) => movePanelToZone("bottom-middle", zone)}
                onDragStateChange={(dragging: boolean, hover: DockZone | null) =>
                  setDockDrag(dragging ? { panelId: "bottom-middle", zone: hover } : null)}
              >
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
              </DockPanel>
                </div>
              </div>
                <DockPanel
                  panelId="right-middle"
                  floating={rightMiddleDock?.floating ?? null}
                  zIndex={floatingZIndex('right-middle')}
                  floatingActive={topFloatingId === 'right-middle'}
                  onBringToFront={() => bringPanelToFront('right-middle')}
                  onFloatingChange={(rect) => setPanelFloating('right-middle', rect)}
                  title={t('ZonePreviewTitle')}
                  icon="search"
                  zone="right-middle"
                  open={rightMiddleDock?.open ?? false}
                  pinned={rightMiddleDock?.pinned ?? true}
                  width={rightMiddleDock?.width}
                  defaultWidth={340}
                  minWidth={260}
                  maxWidth={640}
                  onOpenChange={(open) => updateZoneDock('right-middle', { open })}
                  onPinnedChange={(pinned) => updateZoneDock('right-middle', { pinned })}
                  onWidthChange={(width) => updateZoneDock('right-middle', { width })}
                  onZoneChange={(zone) => movePanelToZone("right-middle", zone)}
                  onDragStateChange={(dragging: boolean, hover: DockZone | null) =>
                    setDockDrag(dragging ? { panelId: "right-middle", zone: hover } : null)}
                >
                  <PreviewPanel context={context} disabled={!workspace.scriptsFolder || !connection.providerId} runSignal={previewSignal} onOpenHelp={openManual} />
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
                </DockPanel>
                <DockPanel
                  panelId="plan"
                  floating={planDock?.floating ?? null}
                  zIndex={floatingZIndex('plan')}
                  floatingActive={topFloatingId === 'plan'}
                  onBringToFront={() => bringPanelToFront('plan')}
                  onFloatingChange={(rect) => setPanelFloating('plan', rect)}
                  asTabPanel
                  title={t('WbPlanTitle')}
                  icon="plan"
                  zone={planDock?.zone ?? 'right'}
                  open={planDock?.open ?? true}
                  pinned={planDock?.pinned ?? true}
                  width={planDock?.width}
                  defaultWidth={460}
                  badge={workspace.plan
                    ? t('WbSelectedCount', [String(planSelectedCount), String(workspace.plan.scripts.length)])
                    : undefined}
                  headerExtra={<HelpButton sectionId="flow" onOpenHelp={openManual} />}
                  onOpenChange={(open) => updatePlanDock({ open })}
                  onPinnedChange={(pinned) => updatePlanDock({ pinned })}
                  onWidthChange={(width) => updatePlanDock({ width })}
                  onZoneChange={(zone) => movePanelToZone("plan", zone)}
                  onDragStateChange={(dragging: boolean, hover: DockZone | null) =>
                    setDockDrag(dragging ? { panelId: "plan", zone: hover } : null)}
                >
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
                </DockPanel>
              </div>
            </div>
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
    </div>
  );
}
