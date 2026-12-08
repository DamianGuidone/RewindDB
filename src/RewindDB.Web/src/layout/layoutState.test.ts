import { afterEach, expect, it, vi } from 'vitest';
import {
  defaultLayoutState,
  loadLayoutState,
  migrateLegacyPlanOpen,
  parseLayoutState,
  saveLayoutState,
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

it('sin layout guardado migra rewinddb.planOpen', () => {
  localStorage.setItem('rewinddb.planOpen', '0');

  expect(loadLayoutState().panels.plan.open).toBe(false);
});
