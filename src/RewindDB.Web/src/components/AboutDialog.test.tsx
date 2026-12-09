import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { I18nProvider } from '../i18n/I18nProvider';
import { AboutDialog } from './AboutDialog';

function setup(open = true) {
  const onClose = vi.fn();
  render(
    <I18nProvider>
      <AboutDialog open={open} onClose={onClose} />
    </I18nProvider>,
  );
  return onClose;
}

it('cerrado no renderiza nada', () => {
  setup(false);
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('UC-50: muestra marca, copyright y la condición de atribución de la MIT', () => {
  setup();

  const dialog = screen.getByRole('dialog', { name: 'Acerca de RewindDB' });
  expect(dialog).toBeInTheDocument();
  expect(screen.getByText('Copyright (c) 2026 Damián Guidone')).toBeInTheDocument();
  expect(screen.getByText(/Licencia MIT/)).toBeInTheDocument();
  expect(screen.getByText(/incluir el aviso de copyright y este aviso de permiso en todas las copias o porciones sustanciales/)).toBeInTheDocument();
  expect(screen.getByText(/sin garantías de ningún tipo/)).toBeInTheDocument();
});

it('cierra con el botón Cerrar y con Escape', () => {
  const onClose = setup();

  fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
  expect(onClose).toHaveBeenCalledTimes(1);

  fireEvent.keyDown(window, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(2);
});
