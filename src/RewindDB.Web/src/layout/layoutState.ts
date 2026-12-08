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

export interface DockPanelState {
  zone: DockZone;
  open: boolean;
  pinned: boolean;
  width?: number;
  height?: number;
}

export interface LayoutState {
  version: 1;
  panels: Record<string, DockPanelState>;
  /** UC-39a: accesos visibles de la barra de tareas, en orden. */
  taskBar: string[];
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
  };
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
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
      if (isPanelState(panel)) panels[id] = panel;
    }
    // El panel conocido conserva sus defaults si falta en el guardado.
    for (const [id, panel] of Object.entries(fallback.panels)) {
      panels[id] ??= panel;
    }
    const taskBar = isStringArray(parsed.taskBar) && parsed.taskBar.length > 0
      ? parsed.taskBar
      : [...DEFAULT_TASK_BAR];
    return { version: LAYOUT_VERSION, panels, taskBar };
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
