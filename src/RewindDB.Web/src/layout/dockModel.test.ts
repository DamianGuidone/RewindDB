import { afterEach, expect, it } from 'vitest';
import {
  DOCK_LAYOUT_STORAGE_KEY,
  DOCK_TAB_IDS,
  DOCK_TABS,
  dockFloatingTabIds,
  dockModelTabIds,
  dockTabPresent,
  layoutV1ToDockV2,
  loadDockLayoutV2,
  parseDockLayoutV2,
  presetDockLayoutV2,
  saveDockLayoutV2,
  defaultDockLayoutV2,
  withDockModel,
  withDockTabClosed,
  withDockTabDocked,
  withDockTabOpened,
  withDockTabToBorder,
} from './dockModel';
import {
  DEFAULT_TASK_BAR,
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

it('UC-45c: abrir una pestaña oculta la crea seleccionada y sale de hiddenTabs', () => {
  const base = layoutV1ToDockV2(defaultLayoutState());
  expect(base.hiddenTabs).toContain('preview');

  const opened = withDockTabOpened(base, 'preview');
  expect(dockTabPresent(opened.model, 'preview')).toBe(true);
  expect(opened.hiddenTabs).not.toContain('preview');
  const json = JSON.stringify(opened.model);
  expect(json).toContain('"dock-right-middle"');
});

it('UC-45c: cerrar pestañas vacía el tabset y lo elimina; el editor nunca cierra', () => {
  let v2 = layoutV1ToDockV2(defaultLayoutState());
  v2 = withDockTabClosed(v2, 'files');
  expect(v2.hiddenTabs).toContain('files');
  expect(dockModelTabIds(v2.model)).not.toContain('files');
  expect(dockModelTabIds(v2.model)).toContain('sources');

  for (const id of ['sources', 'snippets', 'connection', 'history']) {
    v2 = withDockTabClosed(v2, id);
  }
  expect(JSON.stringify(v2.model)).not.toContain('"dock-left"');

  const withEditor = withDockTabClosed(v2, 'editor');
  expect(dockModelTabIds(withEditor.model)).toContain('editor');
});

it('UC-45c: reabrir tras cerrar todo el grupo recrea el tabset en su columna', () => {
  let v2 = layoutV1ToDockV2(defaultLayoutState());
  for (const id of ['files', 'sources', 'snippets', 'connection', 'history']) {
    v2 = withDockTabClosed(v2, id);
  }
  const reopened = withDockTabOpened(v2, 'history');
  expect(dockModelTabIds(reopened.model)).toContain('history');
  expect(JSON.stringify(reopened.model)).toContain('"dock-left"');
});

it('UC-45d: una pestaña en un border cuenta como presente y se selecciona expandiéndolo', () => {
  const base = layoutV1ToDockV2(defaultLayoutState());
  const model = structuredClone(base.model);
  // Mover `history` del tabset izquierdo a un border izquierdo cerrado.
  const root = model.layout as { children: Array<{ type: string; id?: string; children?: Array<{ id?: string }> }> };
  const left = root.children.find((child) => child.id === 'dock-left')!;
  const historyTab = left.children!.find((tab) => tab.id === 'history')!;
  left.children = left.children!.filter((tab) => tab.id !== 'history');
  model.borders = [{
    type: 'border',
    location: 'left',
    selected: -1,
    children: [historyTab as never],
  }];

  const v2 = { ...base, model };
  expect(dockTabPresent(v2.model, 'history')).toBe(true);
  expect(v2.hiddenTabs).not.toContain('history');

  const opened = withDockTabOpened(v2, 'history');
  expect(opened.model.borders?.[0]?.selected).toBe(0);
});

it('UC-45d: mover una pestaña a un borde la deja colapsada y presente; cerrarla limpia el border', () => {
  const base = layoutV1ToDockV2(defaultLayoutState());

  const bordered = withDockTabToBorder(base, 'history', 'left');
  expect(bordered.model.borders).toHaveLength(1);
  expect(bordered.model.borders?.[0]?.location).toBe('left');
  expect(bordered.model.borders?.[0]?.selected).toBe(-1);
  expect(bordered.model.borders?.[0]?.children?.map((tab) => tab.id)).toEqual(['history']);
  expect(bordered.hiddenTabs).not.toContain('history');
  expect(dockTabPresent(bordered.model, 'history')).toBe(true);

  const closed = withDockTabClosed(bordered, 'history');
  expect(closed.model.borders ?? []).toHaveLength(0);
  expect(closed.hiddenTabs).toContain('history');

  // El editor nunca va al borde.
  expect(withDockTabToBorder(base, 'editor', 'left')).toBe(base);
});

it('UC-45d: withDockModel poda los borders vacíos que deja el motor', () => {
  const base = layoutV1ToDockV2(defaultLayoutState());
  const model = structuredClone(base.model);
  model.borders = [
    { type: 'border', location: 'left', selected: -1, children: [] },
    {
      type: 'border',
      location: 'right',
      selected: -1,
      children: [{ type: 'tab', id: 'plan', name: 'plan', component: 'plan' }],
    },
  ];

  const cleaned = withDockModel(base, model);
  expect(cleaned.model.borders).toHaveLength(1);
  expect(cleaned.model.borders?.[0]?.location).toBe('right');
});

it('UC-45e: anclar una flotante la devuelve seleccionada a su grupo; preset/reset nacen limpios', () => {
  const floating = layoutV1ToDockV2(withPanelState(defaultLayoutState(), 'plan', {
    floating: { x: 10, y: 10, width: 400, height: 300 },
  }));
  expect(dockFloatingTabIds(floating.model)).toEqual(['plan']);

  const docked = withDockTabDocked(floating, 'plan');
  expect(dockFloatingTabIds(docked.model)).toEqual([]);
  expect(Object.keys(docked.model.subLayouts ?? {})).toHaveLength(0);
  expect(dockModelTabIds(docked.model)).toContain('plan');
  expect(docked.hiddenTabs).not.toContain('plan');
  // Sale del sublayout y selecciona en su tabset nuevo: sin duplicar.
  expect(dockModelTabIds(docked.model).filter((id) => id === 'plan')).toHaveLength(1);
  // No flotante: no-op misma referencia.
  expect(withDockTabDocked(docked, 'plan')).toBe(docked);

  const preset = presetDockLayoutV2('sequence', defaultLayoutState());
  expect(Object.keys(preset.model.subLayouts ?? {})).toHaveLength(0);
  expect(preset.model.borders ?? []).toHaveLength(0);

  const reset = defaultDockLayoutV2();
  expect(reset.taskBar).toEqual(DEFAULT_TASK_BAR);
  expect(Object.keys(reset.model.subLayouts ?? {})).toHaveLength(0);
});

it('UC-45c: la barra de tareas migra en v2 y sobrevive al roundtrip', () => {
  const v2 = layoutV1ToDockV2(defaultLayoutState());
  expect(v2.taskBar).toContain('plan');
  saveDockLayoutV2(v2);
  expect(loadDockLayoutV2().taskBar).toEqual(v2.taskBar);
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
