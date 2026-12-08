/**
 * UC-38a: estado de layout versionado y persistido. Una única clave con
 * defaults seguros: si el JSON es inválido o la versión no coincide, se
 * vuelve a los defaults y nunca se rompe el arranque.
 */
export type DockZone =
  | 'left'
  | 'left-middle'
  | 'center'
  | 'right-middle'
  | 'right'
  | 'bottom-middle'
  | 'bottom';

/** UC-43a: rectángulo de un panel flotante (ventana interna). */
export interface FloatingRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DockPanelState {
  zone: DockZone;
  open: boolean;
  pinned: boolean;
  width?: number;
  height?: number;
  /** UC-43a: si está presente, el panel flota como ventana interna en ese rectángulo. */
  floating?: FloatingRect;
}

/** UC-41b: grupos de pestañas lógicas (contenedor explorador / inferior). */
export type TabGroupId = 'left' | 'bottom';

export const TAB_IDS = ['files', 'sources', 'snippets', 'connection', 'history', 'execution'] as const;
export type TabId = (typeof TAB_IDS)[number];

export const DEFAULT_TAB_GROUP: Record<TabId, TabGroupId> = {
  files: 'left',
  sources: 'left',
  snippets: 'left',
  connection: 'left',
  history: 'left',
  execution: 'bottom',
};

export const DEFAULT_TAB_ORDER: string[] = [...TAB_IDS];

export interface LayoutState {
  version: 1;
  panels: Record<string, DockPanelState>;
  /** UC-39a: accesos visibles de la barra de tareas, en orden. */
  taskBar: string[];
  /** UC-41b: orden global de las pestañas lógicas. */
  tabOrder: string[];
  /** UC-41b: grupo (contenedor) de cada pestaña lógica. */
  tabGroup: Record<string, TabGroupId>;
  /** UC-43b: orden de flotantes de atrás hacia adelante (el último está al frente). */
  floatingOrder: string[];
}

export const LAYOUT_STORAGE_KEY = 'rewinddb.layout.v1';
export const LAYOUT_VERSION = 1;

/** UC-39a: accesos por defecto de la barra (paneles + comandos frecuentes). */
export const DEFAULT_TASK_BAR: string[] = [
  'files', 'sources', 'plan', 'snippets', 'connection', 'execution', 'trial', 'history', 'palette', 'manual',
];

/** Defaults seguros: Plan a la derecha, explorador a la izquierda, inferior abierto. */
export function defaultLayoutState(): LayoutState {
  return {
    version: LAYOUT_VERSION,
    panels: {
      plan: { zone: 'right', open: true, pinned: true, width: 460 },
      left: { zone: 'left', open: true, pinned: true, width: 280 },
      'left-middle': { zone: 'left-middle', open: false, pinned: true, width: 300 },
      'right-middle': { zone: 'right-middle', open: false, pinned: true, width: 340 },
      bottom: { zone: 'bottom', open: true, pinned: true, height: 220 },
      'bottom-middle': { zone: 'bottom-middle', open: false, pinned: true, height: 220 },
    },
    taskBar: [...DEFAULT_TASK_BAR],
    tabOrder: [...DEFAULT_TAB_ORDER],
    tabGroup: { ...DEFAULT_TAB_GROUP },
    floatingOrder: [],
  };
}

function sanitizeFloatingOrder(value: unknown, knownPanelIds: string[]): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(
    (id): id is string => typeof id === 'string' && knownPanelIds.includes(id),
  ))];
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function sanitizeTabOrder(value: unknown): string[] {
  if (!isStringArray(value)) return [...DEFAULT_TAB_ORDER];
  const known = value.filter((id) => (TAB_IDS as readonly string[]).includes(id));
  const order = [...new Set(known)];
  for (const id of TAB_IDS) {
    if (!order.includes(id)) order.push(id);
  }
  return order;
}

function sanitizeTabGroup(value: unknown): Record<string, TabGroupId> {
  const group: Record<string, TabGroupId> = { ...DEFAULT_TAB_GROUP };
  if (typeof value === 'object' && value !== null) {
    for (const id of TAB_IDS) {
      const candidate = (value as Record<string, unknown>)[id];
      if (candidate === 'left' || candidate === 'bottom') group[id] = candidate;
    }
  }
  // Ningún grupo puede quedar vacío (regla de UC-41b).
  if (!TAB_IDS.some((id) => group[id] === 'bottom')) group.execution = 'bottom';
  if (!TAB_IDS.some((id) => group[id] === 'left')) group.files = 'left';
  return group;
}

function isFloatingRect(value: unknown): value is FloatingRect {
  if (typeof value !== 'object' || value === null) return false;
  const rect = value as Record<string, unknown>;
  return ['x', 'y', 'width', 'height'].every(
    (key) => typeof rect[key] === 'number' && Number.isFinite(rect[key]),
  );
}

function isPanelState(value: unknown): value is DockPanelState {
  if (typeof value !== 'object' || value === null) return false;
  const panel = value as Partial<DockPanelState>;
  const zones: DockZone[] = ['left', 'left-middle', 'center', 'right-middle', 'right', 'bottom-middle', 'bottom'];
  return (
    typeof panel.open === 'boolean'
    && typeof panel.pinned === 'boolean'
    && zones.includes(panel.zone as DockZone)
  );
}

export function parseLayoutState(raw: string | null): LayoutState {
  const fallback = defaultLayoutState();
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as Partial<LayoutState>;
    if (parsed.version !== LAYOUT_VERSION || typeof parsed.panels !== 'object' || parsed.panels === null) {
      return fallback;
    }
    const panels: Record<string, DockPanelState> = {};
    for (const [id, panel] of Object.entries(parsed.panels)) {
      if (isPanelState(panel)) {
        const clean = { ...panel };
        if (clean.floating !== undefined && !isFloatingRect(clean.floating)) delete clean.floating;
        panels[id] = clean;
      }
    }
    // El panel conocido conserva sus defaults si falta en el guardado.
    for (const [id, panel] of Object.entries(fallback.panels)) {
      panels[id] ??= panel;
    }
    const taskBar = isStringArray(parsed.taskBar) && parsed.taskBar.length > 0
      ? parsed.taskBar
      : [...DEFAULT_TASK_BAR];
    return {
      version: LAYOUT_VERSION,
      panels,
      taskBar,
      tabOrder: sanitizeTabOrder(parsed.tabOrder),
      tabGroup: sanitizeTabGroup(parsed.tabGroup),
      floatingOrder: sanitizeFloatingOrder(
        parsed.floatingOrder,
        Object.keys(fallback.panels),
      ),
    };
  } catch {
    return fallback;
  }
}

/** UC-38b: migra la preferencia previa del Plan (`rewinddb.planOpen`). */
export function migrateLegacyPlanOpen(rawPlanOpen: string | null, layout: LayoutState): LayoutState {
  if (rawPlanOpen === null) return layout;
  const plan = layout.panels.plan ?? defaultLayoutState().panels.plan;
  return {
    ...layout,
    panels: { ...layout.panels, plan: { ...plan, open: rawPlanOpen !== '0' } },
  };
}

export function loadLayoutState(): LayoutState {
  try {
    const raw = localStorage.getItem(LAYOUT_STORAGE_KEY);
    const parsed = parseLayoutState(raw);
    if (!raw) {
      return migrateLegacyPlanOpen(localStorage.getItem('rewinddb.planOpen'), parsed);
    }
    return parsed;
  } catch {
    return defaultLayoutState();
  }
}

export function saveLayoutState(layout: LayoutState): void {
  try {
    localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // Sin almacenamiento disponible el layout simplemente no persiste.
  }
}

export function withPanelState(
  layout: LayoutState,
  panelId: string,
  patch: Partial<DockPanelState>,
): LayoutState {
  const current = layout.panels[panelId] ?? defaultLayoutState().panels[panelId];
  if (!current) return layout;
  return {
    ...layout,
    panels: { ...layout.panels, [panelId]: { ...current, ...patch } },
  };
}

/** UC-39a: reemplaza la lista de accesos de la barra (persiste con el layout). */
export function withTaskBar(layout: LayoutState, taskBar: string[]): LayoutState {
  return { ...layout, taskBar: [...taskBar] };
}

/** UC-41b: reemplaza orden y grupo de pestañas (persiste con el layout). */
export function withTabState(
  layout: LayoutState,
  tabOrder: string[],
  tabGroup: Record<string, TabGroupId>,
): LayoutState {
  return { ...layout, tabOrder: [...tabOrder], tabGroup: { ...tabGroup } };
}

/** UC-41b: pestañas de un grupo, en el orden persistido. */
export function tabsOfGroup(layout: LayoutState, group: TabGroupId): string[] {
  return layout.tabOrder.filter((id) => layout.tabGroup[id] === group);
}

/**
 * UC-41b: mueve una pestaña al final de otro grupo. Un grupo nunca queda
 * vacío: mover su última pestaña es un no-op.
 */
export function moveTabToGroup(layout: LayoutState, tabId: string, group: TabGroupId): LayoutState {
  const current = layout.tabGroup[tabId];
  if (!current || current === group) return layout;
  if (tabsOfGroup(layout, current).length <= 1) return layout;
  const tabOrder = [...layout.tabOrder.filter((id) => id !== tabId), tabId];
  return withTabState(layout, tabOrder, { ...layout.tabGroup, [tabId]: group });
}

/** UC-41b: reubica una pestaña en el índice dado dentro de su grupo. */
export function reorderTabInGroup(layout: LayoutState, tabId: string, groupIndex: number): LayoutState {
  const group = layout.tabGroup[tabId];
  if (!group) return layout;
  const groupIds = tabsOfGroup(layout, group).filter((id) => id !== tabId);
  const clamped = Math.max(0, Math.min(groupIndex, groupIds.length));
  const without = layout.tabOrder.filter((id) => id !== tabId);
  let insertAt: number;
  if (clamped >= groupIds.length) {
    const last = groupIds[groupIds.length - 1];
    insertAt = last ? without.indexOf(last) + 1 : without.length;
  } else {
    insertAt = without.indexOf(groupIds[clamped]);
  }
  const tabOrder = [...without.slice(0, insertAt), tabId, ...without.slice(insertAt)];
  return withTabState(layout, tabOrder, layout.tabGroup);
}

/** UC-41b: presets de layout (paneles); las pestañas vuelven a defaults y la barra se conserva. */
export type LayoutPresetId = 'sequence' | 'writing' | 'execution';

export interface LayoutPresetDefinition {
  id: LayoutPresetId;
  labelKey: string;
  panels: Record<string, DockPanelState>;
}

function presetPanel(zone: DockZone, open: boolean, size?: Partial<DockPanelState>): DockPanelState {
  return { zone, open, pinned: true, ...size };
}

export const LAYOUT_PRESETS: Record<LayoutPresetId, LayoutPresetDefinition> = {
  sequence: {
    id: 'sequence',
    labelKey: 'LayoutPresetSequence',
    panels: {
      plan: presetPanel('right', true, { width: 460 }),
      left: presetPanel('left', true, { width: 280 }),
      'left-middle': presetPanel('left-middle', false, { width: 300 }),
      'right-middle': presetPanel('right-middle', false, { width: 340 }),
      bottom: presetPanel('bottom', true, { height: 220 }),
      'bottom-middle': presetPanel('bottom-middle', false, { height: 220 }),
    },
  },
  writing: {
    id: 'writing',
    labelKey: 'LayoutPresetWriting',
    panels: {
      plan: presetPanel('right', false, { width: 460 }),
      left: presetPanel('left', true, { width: 280 }),
      'left-middle': presetPanel('left-middle', true, { width: 300 }),
      'right-middle': presetPanel('right-middle', false, { width: 340 }),
      bottom: presetPanel('bottom', false, { height: 220 }),
      'bottom-middle': presetPanel('bottom-middle', false, { height: 220 }),
    },
  },
  execution: {
    id: 'execution',
    labelKey: 'LayoutPresetExecution',
    panels: {
      plan: presetPanel('right', true, { width: 460 }),
      left: presetPanel('left', false, { width: 280 }),
      'left-middle': presetPanel('left-middle', false, { width: 300 }),
      'right-middle': presetPanel('right-middle', true, { width: 340 }),
      bottom: presetPanel('bottom', true, { height: 280 }),
      'bottom-middle': presetPanel('bottom-middle', true, { height: 240 }),
    },
  },
};

export function layoutWithPreset(current: LayoutState, presetId: LayoutPresetId): LayoutState {
  const preset = LAYOUT_PRESETS[presetId];
  const panels: Record<string, DockPanelState> = {};
  for (const [id, panel] of Object.entries(preset.panels)) {
    panels[id] = { ...panel };
  }
  return {
    version: LAYOUT_VERSION,
    panels,
    taskBar: [...current.taskBar],
    tabOrder: [...DEFAULT_TAB_ORDER],
    tabGroup: { ...DEFAULT_TAB_GROUP },
    floatingOrder: [],
  };
}

/** UC-43b: reemplaza el orden de flotantes (persiste con el layout). */
export function withFloatingOrder(layout: LayoutState, floatingOrder: string[]): LayoutState {
  return { ...layout, floatingOrder: [...floatingOrder] };
}

/** UC-43b: trae un flotante al frente (no-op, misma referencia, si ya lo está). */
export function bringFloatingToFront(layout: LayoutState, panelId: string): LayoutState {
  const order = layout.floatingOrder.filter((id) => id !== panelId);
  if (order.length === layout.floatingOrder.length - 1
    && layout.floatingOrder[layout.floatingOrder.length - 1] === panelId) {
    return layout;
  }
  return withFloatingOrder(layout, [...order, panelId]);
}

/** UC-43b: quita un panel del orden al anclarlo (no-op si no estaba). */
export function removeFromFloatingOrder(layout: LayoutState, panelId: string): LayoutState {
  if (!layout.floatingOrder.includes(panelId)) return layout;
  return withFloatingOrder(layout, layout.floatingOrder.filter((id) => id !== panelId));
}

/** UC-41b: restablecer = defaults completos. */
export function resetLayoutState(): LayoutState {
  return defaultLayoutState();
}
