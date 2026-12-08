import { afterEach, expect, it, vi } from 'vitest';
import {
  DEFAULT_TAB_GROUP,
  DEFAULT_TAB_ORDER,
  defaultLayoutState,
  bringFloatingToFront,
  layoutWithPreset,
  loadLayoutState,
  migrateLegacyPlanOpen,
  moveTabToGroup,
  parseLayoutState,
  removeFromFloatingOrder,
  reorderTabInGroup,
  resetLayoutState,
  saveLayoutState,
  tabsOfGroup,
  withPanelState,
} from './layoutState';

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

it('sin guardado usa defaults seguros con el Plan a la derecha', () => {
  const layout = parseLayoutState(null);

  expect(layout.version).toBe(1);
  expect(layout.panels.plan).toMatchObject({ zone: 'right', open: true, pinned: true, width: 460 });
});

it('JSON inválido o versión distinta vuelve a defaults sin romper', () => {
  expect(parseLayoutState('{no json')).toEqual(defaultLayoutState());
  expect(parseLayoutState(JSON.stringify({ version: 99, panels: {} }))).toEqual(defaultLayoutState());
});

it('conserva paneles válidos y rellena los conocidos que falten', () => {
  const layout = parseLayoutState(JSON.stringify({
    version: 1,
    panels: { plan: { zone: 'left', open: false, pinned: false, width: 300 } },
  }));

  expect(layout.panels.plan).toMatchObject({ zone: 'left', open: false, width: 300 });
  expect(layout.panels.plan.width).toBe(300);
});

it('migra la preferencia previa del Plan sin perder el oculto', () => {
  const migrated = migrateLegacyPlanOpen('0', defaultLayoutState());

  expect(migrated.panels.plan.open).toBe(false);
  expect(migrateLegacyPlanOpen(null, defaultLayoutState()).panels.plan.open).toBe(true);
});

it('la barra por defecto trae paneles y comandos frecuentes', () => {
  const layout = parseLayoutState(null);

  expect(layout.taskBar).toContain('plan');
  expect(layout.taskBar).toContain('palette');
  expect(layout.taskBar).toContain('manual');
});

it('taskBar inválida vuelve a defaults y la válida se conserva', () => {
  expect(parseLayoutState(JSON.stringify({ version: 1, panels: {}, taskBar: 'nope' })).taskBar)
    .toContain('plan');
  const custom = parseLayoutState(JSON.stringify({
    version: 1,
    panels: {},
    taskBar: ['plan', 'history'],
  }));
  expect(custom.taskBar).toEqual(['plan', 'history']);
});

it('persiste y recarga el layout completo', () => {
  const layout = withPanelState(defaultLayoutState(), 'plan', { width: 620, pinned: false });
  saveLayoutState(layout);

  const loaded = loadLayoutState();
  expect(loaded.panels.plan).toMatchObject({ width: 620, pinned: false, open: true });
});

it('un layout v1 anterior sin pestañas carga los defaults de UC-41b', () => {
  const layout = parseLayoutState(JSON.stringify({ version: 1, panels: {}, taskBar: ['plan'] }));

  expect(layout.tabOrder).toEqual(DEFAULT_TAB_ORDER);
  expect(layout.tabGroup).toEqual(DEFAULT_TAB_GROUP);
  expect(tabsOfGroup(layout, 'left')).toEqual(['files', 'sources', 'snippets', 'connection', 'history']);
  expect(tabsOfGroup(layout, 'bottom')).toEqual(['execution']);
});

it('mover de grupo persiste al final y el último del grupo no se mueve', () => {
  const layout = defaultLayoutState();

  // Ejecución es la única del grupo inferior: no-op.
  expect(moveTabToGroup(layout, 'execution', 'left')).toEqual(layout);

  const moved = moveTabToGroup(layout, 'history', 'bottom');
  expect(moved.tabGroup.history).toBe('bottom');
  expect(tabsOfGroup(moved, 'bottom')).toEqual(['execution', 'history']);
  expect(tabsOfGroup(moved, 'left')).not.toContain('history');

  // Con Historial en abajo, Ejecución ya se puede mover.
  const moved2 = moveTabToGroup(moved, 'execution', 'left');
  expect(moved2.tabGroup.execution).toBe('left');
  expect(tabsOfGroup(moved2, 'bottom')).toEqual(['history']);
});

it('reordenar dentro del grupo respeta el índice destino', () => {
  const layout = defaultLayoutState();

  const reordered = reorderTabInGroup(layout, 'files', 2);
  expect(tabsOfGroup(reordered, 'left')).toEqual(['sources', 'snippets', 'files', 'connection', 'history']);

  const toEnd = reorderTabInGroup(layout, 'files', 99);
  expect(tabsOfGroup(toEnd, 'left')).toEqual(['sources', 'snippets', 'connection', 'history', 'files']);
});

it('los presets fijan paneles y restablecen pestañas conservando la barra', () => {
  const custom = withPanelState(
    moveTabToGroup(defaultLayoutState(), 'history', 'bottom'),
    'plan',
    { zone: 'left', open: false, width: 300 },
  );

  const writing = layoutWithPreset(custom, 'writing');
  expect(writing.panels.plan.open).toBe(false);
  expect(writing.panels['left-middle'].open).toBe(true);
  expect(writing.panels.bottom.open).toBe(false);
  expect(writing.tabGroup).toEqual(DEFAULT_TAB_GROUP);
  expect(writing.taskBar).toEqual(custom.taskBar);

  const execution = layoutWithPreset(custom, 'execution');
  expect(execution.panels.bottom).toMatchObject({ open: true, height: 280 });
  expect(execution.panels['bottom-middle']).toMatchObject({ open: true, height: 240 });

  expect(resetLayoutState()).toEqual(defaultLayoutState());
});

it('el rectángulo flotante válido se conserva y el inválido se descarta sin perder el panel', () => {
  const ok = parseLayoutState(JSON.stringify({
    version: 1,
    panels: { plan: { zone: 'right', open: true, pinned: true, floating: { x: 10, y: 20, width: 400, height: 300 } } },
  }));
  expect(ok.panels.plan.floating).toEqual({ x: 10, y: 20, width: 400, height: 300 });

  const bad = parseLayoutState(JSON.stringify({
    version: 1,
    panels: { plan: { zone: 'right', open: true, pinned: true, floating: { x: 'a' } } },
  }));
  expect(bad.panels.plan).toMatchObject({ zone: 'right', open: true });
  expect(bad.panels.plan.floating).toBeUndefined();
});

it('aplicar un preset ancla los paneles flotantes', () => {
  const floating = parseLayoutState(JSON.stringify({
    version: 1,
    panels: { plan: { zone: 'right', open: true, pinned: true, floating: { x: 1, y: 2, width: 300, height: 200 } } },
  }));

  expect(layoutWithPreset(floating, 'sequence').panels.plan.floating).toBeUndefined();
});

it('floatingOrder: defaults, sanitizado y traer al frente', () => {
  expect(parseLayoutState(null).floatingOrder).toEqual([]);
  expect(parseLayoutState(JSON.stringify({ version: 1, panels: {} })).floatingOrder).toEqual([]);

  const dirty = parseLayoutState(JSON.stringify({
    version: 1,
    panels: {},
    floatingOrder: ['plan', 'nope', 'plan', 'bottom', 42],
  }));
  expect(dirty.floatingOrder).toEqual(['plan', 'bottom']);

  const front = bringFloatingToFront(dirty, 'plan');
  expect(front.floatingOrder).toEqual(['bottom', 'plan']);
  // Ya al frente: misma referencia (sin re-render ni guardado extra).
  expect(bringFloatingToFront(front, 'plan')).toBe(front);

  expect(removeFromFloatingOrder(front, 'plan').floatingOrder).toEqual(['bottom']);
  expect(removeFromFloatingOrder(front, 'left')).toBe(front);
});

it('aplicar un preset vacía el orden de flotantes', () => {
  const custom = bringFloatingToFront(defaultLayoutState(), 'plan');

  expect(layoutWithPreset(custom, 'sequence').floatingOrder).toEqual([]);
});

it('sin layout guardado migra rewinddb.planOpen', () => {
  localStorage.setItem('rewinddb.planOpen', '0');

  expect(loadLayoutState().panels.plan.open).toBe(false);
});
