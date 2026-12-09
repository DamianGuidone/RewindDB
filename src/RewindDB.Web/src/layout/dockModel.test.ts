import { afterEach, expect, it } from 'vitest';
import {
  DOCK_LAYOUT_STORAGE_KEY,
  DOCK_TAB_IDS,
  DOCK_TABS,
  dockModelTabIds,
  layoutV1ToDockV2,
  loadDockLayoutV2,
  parseDockLayoutV2,
  presetDockLayoutV2,
  saveDockLayoutV2,
} from './dockModel';
import {
  defaultLayoutState,
  moveTabToGroup,
  saveLayoutState,
  withPanelState,
} from './layoutState';

afterEach(() => {
  localStorage.clear();
});

function tabIds(v2: ReturnType<typeof layoutV1ToDockV2>): string[] {
  return dockModelTabIds(v2.model);
}

it('el registro de pestañas es único y el editor vive en el centro', () => {
  expect(new Set(DOCK_TAB_IDS).size).toBe(DOCK_TAB_IDS.length);
  expect(DOCK_TABS.find((tab) => tab.id === 'editor')?.defaultContainer).toBe('center');
  expect(DOCK_TABS.find((tab) => tab.id === 'plan')?.defaultContainer).toBe('right');
  expect(DOCK_TABS.find((tab) => tab.id === 'ai')?.defaultContainer).toBe('right-middle');
});

it('el layout por defecto migra a las 7 zonas con el editor en el centro', () => {
  const v2 = layoutV1ToDockV2(defaultLayoutState());
  const ids = tabIds(v2);

  expect(ids).toContain('editor');
  expect(ids).toContain('plan');
  expect(ids).toContain('execution');
  // Cerradas por defecto en v1: detalle, derecha-medio y abajo-medio no están en el árbol.
  expect(ids).not.toContain('detail');
  expect(ids).not.toContain('preview');
  expect(ids).not.toContain('ai');
  expect(ids).not.toContain('trial');
  expect(v2.hiddenTabs).toEqual(expect.arrayContaining(['detail', 'preview', 'ai', 'trial']));
});

it('un panel cerrado en v1 migra a hiddenTabs y sale del árbol', () => {
  const v1 = withPanelState(defaultLayoutState(), 'plan', { open: false });
  const v2 = layoutV1ToDockV2(v1);

  expect(v2.hiddenTabs).toContain('plan');
  expect(tabIds(v2)).not.toContain('plan');
});

it('las pestañas movidas de grupo (UC-41b) migran a su nuevo tabset', () => {
  const v1 = moveTabToGroup(defaultLayoutState(), 'history', 'bottom');
  const v2 = layoutV1ToDockV2(v1);
  const json = JSON.stringify(v2.model);

  expect(tabIds(v2)).toContain('history');
  expect(tabIds(v2)).toContain('execution');
  // execution e history comparten tabset (el JSON los agrupa en el mismo nodo).
  expect(json).toMatch(/"dock-bottom"[\s\S]*?"history"/);
});

it('un flotante v1 migra a subLayouts float con su rectángulo intacto', () => {
  const rect = { x: 120, y: 80, width: 460, height: 320 };
  const v1 = withPanelState(defaultLayoutState(), 'plan', { floating: rect });
  const v2 = layoutV1ToDockV2(v1);

  expect(v2.model.subLayouts?.plan?.type).toBe('float');
  expect(v2.model.subLayouts?.plan?.rect).toEqual(rect);
  expect(tabIds(v2)).toContain('plan'); // está, pero flotante
  expect(v2.hiddenTabs).not.toContain('plan');
});

it('los presets v1 se convierten a v2 coherentes', () => {
  const writing = presetDockLayoutV2('writing', defaultLayoutState());
  expect(writing.hiddenTabs).toContain('plan');
  expect(tabIds(writing)).toContain('detail');
  expect(tabIds(writing)).toContain('editor');

  const execution = presetDockLayoutV2('execution', defaultLayoutState());
  expect(tabIds(execution)).toContain('preview');
  expect(tabIds(execution)).toContain('trial');
  expect(execution.hiddenTabs).toContain('files');
});

it('parseDockLayoutV2 inválido vuelve a la migración desde v1 sin romper', () => {
  expect(parseDockLayoutV2('{no json', defaultLayoutState())).toEqual(
    layoutV1ToDockV2(defaultLayoutState()),
  );
  expect(parseDockLayoutV2(JSON.stringify({ version: 1 }), defaultLayoutState()))
    .toEqual(layoutV1ToDockV2(defaultLayoutState()));
});

it('loadDockLayoutV2 migra desde el v1 guardado y persiste v2 sin tocar v1', () => {
  const v1 = withPanelState(defaultLayoutState(), 'plan', { open: false });
  saveLayoutState(v1);

  const loaded = loadDockLayoutV2();
  expect(loaded.hiddenTabs).toContain('plan');
  expect(JSON.parse(localStorage.getItem(DOCK_LAYOUT_STORAGE_KEY) ?? '{}').version).toBe(2);
  expect(JSON.parse(localStorage.getItem('rewinddb.layout.v1') ?? '{}').panels.plan.open).toBe(false);
});

it('roundtrip save/load conserva el modelo y limpia hiddenTabs desconocidas', () => {
  const v2 = layoutV1ToDockV2(defaultLayoutState());
  saveDockLayoutV2(v2);
  expect(loadDockLayoutV2().model).toEqual(v2.model);

  localStorage.setItem(DOCK_LAYOUT_STORAGE_KEY, JSON.stringify({
    ...v2,
    hiddenTabs: ['plan', 'nope', 'plan'],
  }));
  expect(loadDockLayoutV2().hiddenTabs).toEqual(['plan']);
});
