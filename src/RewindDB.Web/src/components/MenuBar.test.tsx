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
            entries: [
              { commandId: 'save', checked: false, shortcut: 'Ctrl+S' },
              { separator: true },
              { commandId: 'manual' },
            ],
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

  fireEvent.click(document.querySelector('.menu-bar-button') as HTMLElement);
  const menu = screen.getByRole('menu', { name: 'Archivo' });
  fireEvent.click(within(menu).getAllByRole('menuitemcheckbox').find((el) => el.textContent?.includes('Guardar'))!);

  expect(run).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('menu', { name: 'Archivo' })).toBeNull();
});

it('UC-46: la marca va primero y las herramientas al final de la fila', () => {
  render(
    <I18nProvider>
      <MenuBar
        menus={[{ id: 'file', labelKey: 'MenuFile', entries: [{ commandId: 'save' }] }]}
        commands={[{ id: 'save', label: 'Guardar', run: vi.fn() }]}
        brand={<span>RewindDB</span>}
        rightSlot={<span>Herramientas</span>}
      />
    </I18nProvider>,
  );

  const bar = screen.getByRole('menubar');
  const children = [...bar.children];
  expect(children[0]).toHaveTextContent('RewindDB');
  expect(children[children.length - 1]).toHaveTextContent('Herramientas');
  expect(bar.querySelector('.menu-tools')).not.toBeNull();
});

it('muestra checks y atajos, y Alt+letra ejecuta el ítem', () => {
  const run = setup();

  fireEvent.click(document.querySelector('.menu-bar-button') as HTMLElement);
  const menu = screen.getByRole('menu', { name: 'Archivo' });
  const save = within(menu).getAllByRole('menuitemcheckbox').find((el) => el.textContent?.includes('Guardar'))!;
  expect(save).toHaveAttribute('aria-checked', 'false');

  // Alt+G (mnemónico de Guardar) ejecuta sin abrir menú nuevo.
  fireEvent.keyDown(document, { key: 'g', altKey: true });
  expect(run).toHaveBeenCalledTimes(1);
});

it('navega con flechas entre menús y cierra con Escape', () => {
  setup();

  const fileButton = document.querySelector('.menu-bar-button') as HTMLElement;
  fireEvent.keyDown(fileButton, { key: 'ArrowDown' });
  const menu = screen.getByRole('menu', { name: 'Archivo' });
  expect(
    within(menu).getAllByRole('menuitemcheckbox').some((el) => el.textContent?.includes('Guardar')),
  ).toBe(true);

  fireEvent.keyDown(menu, { key: 'Escape' });
  expect(screen.queryByRole('menu', { name: 'Archivo' })).toBeNull();
});
