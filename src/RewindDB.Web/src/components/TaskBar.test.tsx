import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { I18nProvider } from '../i18n/I18nProvider';
import { TaskBar } from './TaskBar';

it('muestra accesos, marca el activo y avisa al activar', () => {
  const onPlan = vi.fn();
  const onFiles = vi.fn();
  render(
    <I18nProvider>
      <TaskBar
        items={[
          { id: 'plan', labelKey: 'WbPlanTitle', icon: 'plan', panelId: 'plan', active: true, onActivate: onPlan },
          { id: 'files', labelKey: 'WbFilesTitle', icon: 'files', panelId: 'files', active: false, onActivate: onFiles },
        ]}
      />
    </I18nProvider>,
  );

  const plan = screen.getByRole('button', { name: /Trabajo/ });
  expect(plan).toHaveAttribute('aria-pressed', 'true');
  expect(plan).toHaveAttribute('aria-current', 'true');

  const files = screen.getByRole('button', { name: /Archivos locales/ });
  expect(files).toHaveAttribute('aria-pressed', 'false');

  fireEvent.click(plan);
  expect(onPlan).toHaveBeenCalledTimes(1);
  fireEvent.click(files);
  expect(onFiles).toHaveBeenCalledTimes(1);
});

it('personaliza: quita, mueve, agrega y aplica presets persistiendo el orden', () => {
  const onReorder = vi.fn();
  const onAdd = vi.fn();
  const onReset = vi.fn();
  render(
    <I18nProvider>
      <TaskBar
        items={[
          { id: 'plan', labelKey: 'WbPlanTitle', icon: 'plan', panelId: 'plan', active: true, onActivate: vi.fn() },
          { id: 'files', labelKey: 'WbFilesTitle', icon: 'files', panelId: 'files', active: false, onActivate: vi.fn() },
        ]}
        catalog={[
          { id: 'plan', labelKey: 'WbPlanTitle', icon: 'plan' },
          { id: 'files', labelKey: 'WbFilesTitle', icon: 'files' },
          { id: 'history', labelKey: 'WbHistoryTitle', icon: 'history' },
        ]}
        presets={[{ id: 'minimal', labelKey: 'TaskBarPresetMinimal', ids: ['plan', 'manual'] }]}
        onReorder={onReorder}
        onAdd={onAdd}
        onReset={onReset}
      />
    </I18nProvider>,
  );

  fireEvent.click(screen.getByRole('button', { name: 'Personalizar' }));

  // Mover a la derecha: plan pasa despues de files.
  fireEvent.click(screen.getByRole('button', { name: 'Mover a la derecha: Trabajo' }));
  expect(onReorder).toHaveBeenLastCalledWith(['files', 'plan']);

  // Quitar files.
  fireEvent.click(screen.getByRole('button', { name: /Quitar de la barra: Archivos locales/ }));
  expect(onReorder).toHaveBeenLastCalledWith(['plan']);

  // Agregar history desde el catalogo.
  fireEvent.click(screen.getByRole('button', { name: 'Agregar acceso' }));
  fireEvent.click(screen.getByRole('menuitem', { name: /Historial/ }));
  expect(onAdd).toHaveBeenCalledWith('history');

  // Preset y restablecer.
  fireEvent.click(screen.getByRole('button', { name: 'Mínima' }));
  expect(onReorder).toHaveBeenLastCalledWith(['plan', 'manual']);
  fireEvent.click(screen.getByRole('button', { name: 'Restablecer barra' }));
  expect(onReset).toHaveBeenCalledTimes(1);
});

it('los comandos no llevan estado de panel', () => {
  render(
    <I18nProvider>
      <TaskBar items={[{ id: 'manual', labelKey: 'ManualOpen', icon: 'manual', onActivate: vi.fn() }]} />
    </I18nProvider>,
  );

  expect(screen.getByRole('button', { name: /Manual de usuario/ })).not.toHaveAttribute('aria-pressed');
});
