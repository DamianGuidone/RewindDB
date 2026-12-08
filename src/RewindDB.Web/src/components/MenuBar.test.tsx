import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { I18nProvider } from '../i18n/I18nProvider';
import { MenuBar } from './MenuBar';

function setup() {
  const run = vi.fn();
  render(
    <I18nProvider>
      <MenuBar
        menus={[
          {
            id: 'file',
            labelKey: 'MenuFile',
            entries: [{ commandId: 'save' }, { separator: true }, { commandId: 'manual' }],
          },
          {
            id: 'run',
            labelKey: 'MenuRun',
            entries: [{ commandId: 'apply' }],
          },
        ]}
        commands={[
          { id: 'save', label: 'Guardar', run },
          { id: 'manual', label: 'Manual de usuario', run },
          { id: 'apply', label: 'Aplicar plan…', run },
        ]}
      />
    </I18nProvider>,
  );
  return run;
}

it('abre un menú, ejecuta su comando y cierra', () => {
  const run = setup();

  fireEvent.click(screen.getByRole('menuitem', { name: 'Archivo' }));
  const menu = screen.getByRole('menu', { name: 'Archivo' });
  fireEvent.click(within(menu).getByRole('menuitem', { name: 'Guardar' }));

  expect(run).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('menu', { name: 'Archivo' })).toBeNull();
});

it('navega con flechas entre menús y cierra con Escape', () => {
  setup();

  const fileButton = screen.getByRole('menuitem', { name: 'Archivo' });
  fireEvent.keyDown(fileButton, { key: 'ArrowDown' });
  const menu = screen.getByRole('menu', { name: 'Archivo' });
  expect(within(menu).getByRole('menuitem', { name: 'Guardar' })).toBeInTheDocument();

  fireEvent.keyDown(menu, { key: 'Escape' });
  expect(screen.queryByRole('menu', { name: 'Archivo' })).toBeNull();
});
