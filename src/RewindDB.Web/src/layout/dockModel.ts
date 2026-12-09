import type {
  IJsonModel,
  IJsonRowNode,
  IJsonSubLayout,
  IJsonTabNode,
  IJsonTabSetNode,
} from 'flexlayout-react';
import type { IconName } from '../components/Icons';
import {
  defaultLayoutState,
  layoutWithPreset,
  loadLayoutState,
  tabsOfGroup,
  type DockZone,
  type LayoutPresetId,
  type LayoutState,
} from './layoutState';

/**
 * UC-45b: modelo de layout v2 (árbol flexlayout) y registro de pestañas.
 *
 * La App todavía renderiza con el layout v1 de slots (UC-38→43); esta capa
 * es el modelo puro sobre el que UC-45c va a pintar. La persistencia vive en
 * su propia clave versionada; al cargar sin v2 se migra desde v1 una vez.
 */

export type DockContainerId =
  | 'left'
  | 'left-middle'
  | 'center'
  | 'right-middle'
  | 'right'
  | 'bottom'
  | 'bottom-middle';

export interface DockTabDefinition {
  id: string;
  labelKey: string;
  icon: IconName;
  defaultContainer: DockContainerId;
}

/** Registro único de pestañas lógicas dockeables (el editor es un grupo más). */
export const DOCK_TABS: DockTabDefinition[] = [
  { id: 'files', labelKey: 'WbFilesTitle', icon: 'files', defaultContainer: 'left' },
  { id: 'sources', labelKey: 'WbSourcesTitle', icon: 'sources', defaultContainer: 'left' },
  { id: 'snippets', labelKey: 'WbSnippetsTitle', icon: 'snippets', defaultContainer: 'left' },
  { id: 'connection', labelKey: 'WbConnectionTitle', icon: 'connection', defaultContainer: 'left' },
  { id: 'history', labelKey: 'WbHistoryTitle', icon: 'history', defaultContainer: 'left' },
  { id: 'detail', labelKey: 'ZoneDetailTitle', icon: 'editor', defaultContainer: 'left-middle' },
  { id: 'editor', labelKey: 'WbEditorTitle', icon: 'editor', defaultContainer: 'center' },
  { id: 'preview', labelKey: 'ZonePreviewTitle', icon: 'search', defaultContainer: 'right-middle' },
  { id: 'ai', labelKey: 'WebAiTitle', icon: 'commands', defaultContainer: 'right-middle' },
  { id: 'trial', labelKey: 'WbTrialTitle', icon: 'trial', defaultContainer: 'bottom-middle' },
  { id: 'execution', labelKey: 'WbExecutionTitle', icon: 'execution', defaultContainer: 'bottom' },
  { id: 'plan', labelKey: 'WbPlanTitle', icon: 'plan', defaultContainer: 'right' },
];

export const DOCK_TAB_IDS: string[] = DOCK_TABS.map((tab) => tab.id);

export function dockTabById(id: string): DockTabDefinition | undefined {
  return DOCK_TABS.find((tab) => tab.id === id);
}

export interface DockLayoutV2 {
  version: 2;
  model: IJsonModel;
  /** Pestañas cerradas (fuera del árbol): se reabren en su grupo por defecto. */
  hiddenTabs: string[];
  /** UC-45c: accesos de la barra de tareas (viven en v2 desde esta versión). */
  taskBar: string[];
}

export const DOCK_LAYOUT_STORAGE_KEY = 'rewinddb.layout.v2';

/** Clave del panel v1 por contenedor (la zona derecha se llamaba `plan` en v1). */
const PANEL_KEY: Record<DockContainerId, string> = {
  left: 'left',
  'left-middle': 'left-middle',
  center: 'center',
  'right-middle': 'right-middle',
  right: 'plan',
  bottom: 'bottom',
  'bottom-middle': 'bottom-middle',
};

/** Orden canónico de columnas verticales; las zonas inferiores van en la central. */
const CONTAINER_ORDER: DockContainerId[] = [
  'left', 'left-middle', 'center', 'right-middle', 'right',
];

const ZONE_COLUMN: Record<DockZone, number> = {
  left: 0,
  'left-middle': 1,
  center: 2,
  'right-middle': 3,
  right: 4,
  'bottom-middle': 2,
  bottom: 2,
};

const DEFAULT_WIDTHS: Partial<Record<DockContainerId, number>> = {
  left: 280,
  'left-middle': 300,
  center: 640,
  'right-middle': 340,
  right: 460,
};

const DEFAULT_HEIGHTS: Partial<Record<DockContainerId, number>> = {
  'bottom-middle': 220,
  bottom: 220,
};

function tabNode(id: string): IJsonTabNode {
  return { type: 'tab', id, name: id, component: id, enableFloat: true };
}

function tabSetNode(container: DockContainerId, tabIds: string[], weight: number): IJsonTabSetNode {
  return {
    type: 'tabset',
    id: `dock-${container}`,
    weight,
    selected: 0,
    children: tabIds.map(tabNode),
  };
}

/** Pestañas de un contenedor según el layout v1 (grupos y orden de UC-41b). */
function tabsForContainer(v1: LayoutState, container: DockContainerId): string[] {
  switch (container) {
    case 'left':
      return tabsOfGroup(v1, 'left');
    case 'bottom':
      return tabsOfGroup(v1, 'bottom');
    case 'left-middle':
      return ['detail'];
    case 'center':
      return ['editor'];
    case 'right-middle':
      return ['preview', 'ai'];
    case 'bottom-middle':
      return ['trial'];
    case 'right':
      return ['plan'];
  }
}

/**
 * UC-45b: convierte un layout v1 al árbol v2.
 * - Contenedores abiertos → tabsets en la fila de su zona (pesos = anchos v1).
 * - La columna central apila editor arriba y las zonas inferiores debajo
 *   (abajo-medio, luego abajo), con pesos desde sus altos.
 * - Cerrados → `hiddenTabs`. Flotantes v1 → `subLayouts` float con su rect.
 */
export function layoutV1ToDockV2(v1: LayoutState): DockLayoutV2 {
  const hiddenTabs: string[] = [];
  const subLayouts: Record<string, IJsonSubLayout> = {};
  const visible = new Map<DockContainerId, { tabs: string[]; weight: number }>();

  for (const container of CONTAINER_ORDER) {
    const panel = v1.panels[PANEL_KEY[container]];
    const tabs = tabsForContainer(v1, container);
    if (panel?.floating) {
      subLayouts[PANEL_KEY[container]] = {
        type: 'float',
        rect: { ...panel.floating },
        layout: {
          type: 'row',
          weight: 100,
          children: [tabSetNode(container, tabs, 100)],
        },
      };
      continue;
    }
    if (container !== 'center' && panel && !panel.open) {
      hiddenTabs.push(...tabs);
      continue;
    }
    visible.set(container, {
      tabs,
      weight: panel?.width ?? DEFAULT_WIDTHS[container] ?? 400,
    });
  }

  // Zonas inferiores dentro de la columna central (abajo-medio sobre abajo).
  const bottomNodes: IJsonTabSetNode[] = [];
  for (const container of ['bottom-middle', 'bottom'] as DockContainerId[]) {
    const panel = v1.panels[PANEL_KEY[container]];
    const tabs = tabsForContainer(v1, container);
    if (panel?.floating) {
      subLayouts[PANEL_KEY[container]] = {
        type: 'float',
        rect: { ...panel.floating },
        layout: {
          type: 'row',
          weight: 100,
          children: [tabSetNode(container, tabs, 100)],
        },
      };
      continue;
    }
    if (panel && !panel.open) {
      hiddenTabs.push(...tabs);
      continue;
    }
    bottomNodes.push(tabSetNode(container, tabs, (panel?.height ?? DEFAULT_HEIGHTS[container] ?? 220) / 10));
  }

  const centerColumn: IJsonRowNode = {
    type: 'row',
    id: 'dock-center-column',
    weight: visible.get('center')?.weight ?? DEFAULT_WIDTHS.center!,
    children: [
      tabSetNode('center', ['editor'], 60),
      ...bottomNodes,
    ],
  };

  const verticalContainers = CONTAINER_ORDER.filter(
    (container) => container !== 'center' && visible.has(container),
  ).sort((a, b) => {
    const zoneA = ZONE_COLUMN[v1.panels[PANEL_KEY[a]]?.zone ?? a] - ZONE_COLUMN[a];
    const zoneB = ZONE_COLUMN[v1.panels[PANEL_KEY[b]]?.zone ?? b] - ZONE_COLUMN[b];
    if (zoneA !== zoneB) return zoneA - zoneB;
    return CONTAINER_ORDER.indexOf(a) - CONTAINER_ORDER.indexOf(b);
  });

  const rowChildren: (IJsonRowNode | IJsonTabSetNode)[] = [];
  let centerInserted = false;
  for (const container of verticalContainers) {
    const column = ZONE_COLUMN[v1.panels[PANEL_KEY[container]]?.zone ?? container];
    if (!centerInserted && column > 2) {
      rowChildren.push(centerColumn);
      centerInserted = true;
    }
    const info = visible.get(container)!;
    rowChildren.push(tabSetNode(container, info.tabs, info.weight));
  }
  if (!centerInserted) rowChildren.push(centerColumn);

  const model: IJsonModel = {
    global: {
      tabEnableFloat: true,
      tabEnableFloatIcon: true,
      tabEnablePopout: false,
      enableEdgeDock: true,
      enableEdgeDockIndicators: true,
      borderEnableAutoHide: true,
    },
    borders: [],
    layout: {
      type: 'row',
      id: 'dock-root',
      weight: 100,
      children: rowChildren,
    },
    ...(Object.keys(subLayouts).length > 0 ? { subLayouts } : {}),
  };

  return { version: 2, model, hiddenTabs, taskBar: [...v1.taskBar] };
}

/** UC-45c: layout v2 por defecto (migración del v1 por defecto). */
export function defaultDockLayoutV2(): DockLayoutV2 {
  return layoutV1ToDockV2(defaultLayoutState());
}

/** UC-45b: presets v1 convertidos a v2 (semillas de los presets de UC-45e). */
export function presetDockLayoutV2(presetId: LayoutPresetId, base: LayoutState): DockLayoutV2 {
  return layoutV1ToDockV2(layoutWithPreset(base, presetId));
}

/** UC-45b: ids de pestañas presentes en el árbol (columnas, flotantes y bordes). */
export function dockModelTabIds(model: IJsonModel): string[] {
  const ids: string[] = [];
  const visitRow = (row: IJsonRowNode): void => {
    for (const child of row.children ?? []) {
      if (child.type === 'tabset') {
        for (const tab of child.children ?? []) {
          const tabNode = tab as IJsonTabNode;
          if (tab.type === 'tab') ids.push(tabNode.id ?? tabNode.component ?? '');
        }
      } else {
        visitRow(child);
      }
    }
  };
  visitRow(model.layout);
  for (const sub of Object.values(model.subLayouts ?? {})) visitRow(sub.layout);
  for (const border of model.borders ?? []) {
    for (const tab of border.children ?? []) {
      if (tab.type === 'tab' && tab.id) ids.push(tab.id);
    }
  }
  return ids.filter(Boolean);
}

function isDockLayoutV2(value: unknown): value is DockLayoutV2 {
  if (typeof value !== 'object' || value === null) return false;
  const parsed = value as Partial<DockLayoutV2>;
  const model = parsed.model as IJsonModel | undefined;
  return parsed.version === 2
    && typeof model === 'object'
    && model !== null
    && typeof model.layout === 'object'
    && model.layout !== null
    && model.layout.type === 'row';
}

export function parseDockLayoutV2(raw: string | null, fallbackV1: LayoutState): DockLayoutV2 {
  if (!raw) return layoutV1ToDockV2(fallbackV1);
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!isDockLayoutV2(parsed)) return layoutV1ToDockV2(fallbackV1);
    const hiddenTabs = Array.isArray(parsed.hiddenTabs)
      ? [...new Set(parsed.hiddenTabs.filter(
        (id): id is string => typeof id === 'string' && DOCK_TAB_IDS.includes(id),
      ))]
      : [];
    const taskBar = Array.isArray(parsed.taskBar)
      && parsed.taskBar.length > 0
      && parsed.taskBar.every((id): id is string => typeof id === 'string')
      ? [...parsed.taskBar]
      : [...fallbackV1.taskBar];
    return { version: 2, model: parsed.model, hiddenTabs, taskBar };
  } catch {
    return layoutV1ToDockV2(fallbackV1);
  }
}

export function saveDockLayoutV2(layout: DockLayoutV2): void {
  try {
    localStorage.setItem(DOCK_LAYOUT_STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // Sin almacenamiento disponible el layout simplemente no persiste.
  }
}

/**
 * UC-45b: lee v2 si existe; si no, migra desde el v1 guardado y persiste v2
 * (el v1 queda intacto como respaldo hasta que UC-45c pinte con v2).
 */
export function loadDockLayoutV2(): DockLayoutV2 {
  try {
    const raw = localStorage.getItem(DOCK_LAYOUT_STORAGE_KEY);
    const migrated = parseDockLayoutV2(raw, loadLayoutState());
    if (!raw) saveDockLayoutV2(migrated);
    return migrated;
  } catch {
    return layoutV1ToDockV2(loadLayoutState());
  }
}

// ---------------------------------------------------------------------------
// UC-45c: operaciones puras sobre el JSON del modelo (abrir/cerrar pestañas).
// ---------------------------------------------------------------------------

function deriveHiddenTabs(model: IJsonModel): string[] {
  const present = new Set(dockModelTabIds(model));
  return DOCK_TAB_IDS.filter((id) => id !== 'editor' && !present.has(id));
}

export function dockTabPresent(model: IJsonModel, tabId: string): boolean {
  return dockModelTabIds(model).includes(tabId);
}

type MutableRow = IJsonRowNode & { children: (IJsonRowNode | IJsonTabSetNode)[] };

function collectTabSets(row: MutableRow): IJsonTabSetNode[] {
  const found: IJsonTabSetNode[] = [];
  for (const child of row.children) {
    if (child.type === 'tabset') found.push(child);
    else found.push(...collectTabSets(child as MutableRow));
  }
  return found;
}

function findTabSet(row: MutableRow, tabSetId: string): IJsonTabSetNode | undefined {
  return collectTabSets(row).find((tabSet) => tabSet.id === tabSetId);
}

function findRowById(row: MutableRow, id: string): MutableRow | undefined {
  if (row.id === id) return row;
  for (const child of row.children) {
    if (child.type !== 'tabset') {
      const found = findRowById(child as MutableRow, id);
      if (found) return found;
    }
  }
  return undefined;
}

function containerOfTabSetId(tabSetId: string | undefined): DockContainerId | undefined {
  if (!tabSetId?.startsWith('dock-')) return undefined;
  const suffix = tabSetId.slice('dock-'.length);
  return (Object.keys(PANEL_KEY) as DockContainerId[]).includes(suffix as DockContainerId)
    ? (suffix as DockContainerId)
    : undefined;
}

function selectTabInModel(model: IJsonModel, tabId: string): boolean {
  const rows: MutableRow[] = [model.layout as MutableRow];
  for (const sub of Object.values(model.subLayouts ?? {})) rows.push(sub.layout as MutableRow);
  for (const row of rows) {
    for (const tabSet of collectTabSets(row)) {
      const index = (tabSet.children ?? []).findIndex(
        (tab) => (tab as IJsonTabNode).id === tabId,
      );
      if (index >= 0) {
        tabSet.selected = index;
        return true;
      }
    }
  }
  // UC-45d: una pestaña en un border se selecciona expandiendo ese border.
  for (const border of model.borders ?? []) {
    const index = (border.children ?? []).findIndex(
      (tab) => tab.type === 'tab' && (tab as IJsonTabNode).id === tabId,
    );
    if (index >= 0) {
      border.selected = index;
      return true;
    }
  }
  return false;
}

function removeTabFromRow(row: MutableRow, tabId: string): boolean {
  let removed = false;
  const kept: (IJsonRowNode | IJsonTabSetNode)[] = [];
  for (const child of row.children) {
    if (child.type === 'tabset') {
      const before = (child.children ?? []).length;
      child.children = (child.children ?? []).filter(
        (tab) => (tab as IJsonTabNode).id !== tabId,
      );
      if (child.children.length !== before) {
        removed = true;
        if (child.children.length === 0) continue;
        const tabSet = child as IJsonTabSetNode;
        tabSet.selected = Math.min(tabSet.selected ?? 0, tabSet.children!.length - 1);
      }
      kept.push(child);
    } else {
      if (removeTabFromRow(child as MutableRow, tabId)) removed = true;
      if ((child.children ?? []).length > 0) kept.push(child);
    }
  }
  row.children = kept;
  return removed;
}

/**
 * UC-45c: abre (o selecciona) una pestaña en el árbol. Si su tabset por
 * defecto no existe, lo crea en la columna de su zona (o en la columna
 * central para las zonas inferiores). El editor siempre está presente.
 */
export function withDockTabOpened(v2: DockLayoutV2, tabId: string): DockLayoutV2 {
  const definition = dockTabById(tabId);
  if (!definition) return v2;
  const model = structuredClone(v2.model) as IJsonModel;
  const root = model.layout as MutableRow;

  if (dockTabPresent(model, tabId)) {
    selectTabInModel(model, tabId);
    return { ...v2, model, hiddenTabs: deriveHiddenTabs(model) };
  }

  const tabSetId = `dock-${definition.defaultContainer}`;
  const existing = findTabSet(root, tabSetId);
  if (existing) {
    existing.children = [...(existing.children ?? []), tabNode(tabId)];
    existing.selected = existing.children.length - 1;
    return { ...v2, model, hiddenTabs: deriveHiddenTabs(model) };
  }

  const isBottomContainer = definition.defaultContainer === 'bottom'
    || definition.defaultContainer === 'bottom-middle';
  const weight = definition.defaultContainer === 'center'
    ? 60
    : isBottomContainer
      ? (DEFAULT_HEIGHTS[definition.defaultContainer] ?? 220) / 10
      : (DEFAULT_WIDTHS[definition.defaultContainer] ?? 300);
  // Un tabset recién creado nace con todas sus pestañas por defecto
  // (p. ej. Preview + IA juntas, como en el contenedor UC-40b).
  const defaultTabs = DOCK_TABS
    .filter((tab) => tab.defaultContainer === definition.defaultContainer)
    .map((tab) => tab.id);
  const newTabSet = tabSetNode(
    definition.defaultContainer,
    defaultTabs.length > 0 ? defaultTabs : [tabId],
    weight,
  );
  newTabSet.selected = Math.max(0, newTabSet.children!.findIndex((tab) => (tab as IJsonTabNode).id === tabId));

  if (definition.defaultContainer === 'bottom' || definition.defaultContainer === 'bottom-middle') {
    const centerColumn = findRowById(root, 'dock-center-column');
    if (centerColumn) {
      const order = ['dock-center', 'dock-bottom-middle', 'dock-bottom'];
      const insertAt = centerColumn.children.findIndex((child) => {
        if (child.type !== 'tabset') return false;
        return order.indexOf(child.id ?? '') > order.indexOf(tabSetId);
      });
      if (insertAt >= 0) centerColumn.children.splice(insertAt, 0, newTabSet);
      else centerColumn.children.push(newTabSet);
      return { ...v2, model, hiddenTabs: deriveHiddenTabs(model) };
    }
  }

  const targetColumn = ZONE_COLUMN[definition.defaultContainer];
  const insertAt = root.children.findIndex((child) => {
    if (child.type === 'tabset') {
      const container = containerOfTabSetId(child.id);
      return container ? ZONE_COLUMN[container] > targetColumn : false;
    }
    // La columna central ocupa la posición 2.
    return 2 > targetColumn;
  });
  if (insertAt >= 0) root.children.splice(insertAt, 0, newTabSet);
  else root.children.push(newTabSet);
  return { ...v2, model, hiddenTabs: deriveHiddenTabs(model) };
}

/**
 * UC-45c: flexlayout pinta el `name` del nodo JSON en la pestaña y no ofrece
 * render propio del botón: la capa UI localiza los nombres al serializar
 * (el modelo puro guarda el id; acá se escribe la etiqueta visible).
 */
export function withLocalizedTabNames(
  model: IJsonModel,
  labelFor: (tabId: string) => string,
): IJsonModel {
  const clone = structuredClone(model) as IJsonModel;
  const visitRow = (row: IJsonRowNode): void => {
    for (const child of row.children ?? []) {
      if (child.type === 'tabset') {
        for (const tab of child.children ?? []) {
          const tabNode = tab as IJsonTabNode;
          if (tabNode.id) tabNode.name = labelFor(tabNode.id);
        }
      } else {
        visitRow(child);
      }
    }
  };
  visitRow(clone.layout);
  for (const sub of Object.values(clone.subLayouts ?? {})) visitRow(sub.layout);
  return clone;
}

/** UC-45e: quita sublayouts flotantes sin pestañas (residuo al re-anclar). */
function pruneEmptySubLayouts(model: IJsonModel): void {
  if (!model.subLayouts) return;
  for (const [key, sub] of Object.entries(model.subLayouts)) {
    if (dockModelTabIds({ layout: sub.layout }).length === 0) delete model.subLayouts[key];
  }
}

/** UC-45c: reemplaza el modelo serializado (p. ej. desde onModelChange) y deriva hiddenTabs. */
export function withDockModel(v2: DockLayoutV2, model: IJsonModel): DockLayoutV2 {
  // UC-45d/e: el motor deja borders y sublayouts vacíos al sacar su última
  // pestaña; se podan para que el JSON guardado quede limpio.
  const cleaned = model.borders
    ? { ...model, borders: model.borders.filter((border) => (border.children ?? []).length > 0) }
    : model;
  pruneEmptySubLayouts(cleaned);
  return { ...v2, model: cleaned, hiddenTabs: deriveHiddenTabs(cleaned) };
}

/** UC-45c: cierra una pestaña (el editor nunca se cierra). */
export function withDockTabClosed(v2: DockLayoutV2, tabId: string): DockLayoutV2 {
  if (tabId === 'editor' || !dockTabPresent(v2.model, tabId)) return v2;
  const model = structuredClone(v2.model) as IJsonModel;
  removeTabFromRow(model.layout as MutableRow, tabId);
  for (const sub of Object.values(model.subLayouts ?? {})) {
    removeTabFromRow(sub.layout as MutableRow, tabId);
  }
  // UC-45d: también sale de los borders (y el border vacío desaparece).
  if (model.borders) {
    for (const border of model.borders) {
      border.children = (border.children ?? []).filter(
        (tab) => (tab as IJsonTabNode).id !== tabId,
      );
      if (border.selected !== undefined && border.selected >= border.children.length) {
        border.selected = border.children.length - 1;
      }
    }
    model.borders = model.borders.filter((border) => (border.children ?? []).length > 0);
  }
  pruneEmptySubLayouts(model);
  return { ...v2, model, hiddenTabs: deriveHiddenTabs(model) };
}

/**
 * UC-45d: ancla una pestaña en un borde como tira colapsable (selected -1).
 * El drop del motor al edge crea splits, no borders (verificado por CDP en
 * el spike), así que el borde se crea por comando/menú contextual y desde
 * la tira el arrastre nativo vuelve a funcionar.
 */
export type DockBorderLocation = 'left' | 'right' | 'top' | 'bottom';

export function withDockTabToBorder(
  v2: DockLayoutV2,
  tabId: string,
  location: DockBorderLocation,
): DockLayoutV2 {
  if (tabId === 'editor' || !dockTabById(tabId)) return v2;
  const closed = withDockTabClosed(v2, tabId);
  const model = structuredClone(closed.model) as IJsonModel;
  model.borders = model.borders ?? [];
  let border = model.borders.find((entry) => entry.location === location);
  if (!border) {
    border = { type: 'border', location, selected: -1, children: [] };
    model.borders.push(border);
  }
  border.children = [...(border.children ?? []), tabNode(tabId)];
  return { ...closed, model, hiddenTabs: deriveHiddenTabs(model) };
}

/** UC-45e: ids de pestañas que viven en layouts flotantes (subLayouts). */
export function dockFloatingTabIds(model: IJsonModel): string[] {
  const ids: string[] = [];
  const visitRow = (row: IJsonRowNode): void => {
    for (const child of row.children ?? []) {
      if (child.type === 'tabset') {
        for (const tab of child.children ?? []) {
          const tabNode = tab as IJsonTabNode;
          if (tabNode.id) ids.push(tabNode.id);
        }
      } else {
        visitRow(child);
      }
    }
  };
  for (const sub of Object.values(model.subLayouts ?? {})) visitRow(sub.layout);
  return ids;
}

/**
 * UC-45e: ancla una pestaña flotante de vuelta a su grupo por defecto
 * (sale del sublayout y se abre seleccionada en el árbol principal).
 */
export function withDockTabDocked(v2: DockLayoutV2, tabId: string): DockLayoutV2 {
  if (tabId === 'editor' || !dockFloatingTabIds(v2.model).includes(tabId)) return v2;
  return withDockTabOpened(withDockTabClosed(v2, tabId), tabId);
}
