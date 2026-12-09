import type {
  IJsonModel,
  IJsonRowNode,
  IJsonSubLayout,
  IJsonTabNode,
  IJsonTabSetNode,
} from 'flexlayout-react';
import type { IconName } from '../components/Icons';
import {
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
      tabEnablePopout: false,
      enableEdgeDock: true,
      enableEdgeDockIndicators: true,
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

  return { version: 2, model, hiddenTabs };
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
    return { version: 2, model: parsed.model, hiddenTabs };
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
