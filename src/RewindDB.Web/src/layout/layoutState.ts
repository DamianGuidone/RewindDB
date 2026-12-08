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
}

export const LAYOUT_STORAGE_KEY = 'rewinddb.layout.v1';
export const LAYOUT_VERSION = 1;

/** Defaults seguros centrados en el Plan (único panel dockeado en esta fase). */
export function defaultLayoutState(): LayoutState {
  return {
    version: LAYOUT_VERSION,
    panels: {
      plan: { zone: 'right', open: true, pinned: true, width: 460 },
    },
  };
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
    return { version: LAYOUT_VERSION, panels };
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
    version: LAYOUT_VERSION,
    panels: { ...layout.panels, [panelId]: { ...current, ...patch } },
  };
}
