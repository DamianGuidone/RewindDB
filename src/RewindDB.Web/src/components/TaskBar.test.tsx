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

  const plan = screen.getByRole('button', { name: /Plan/ });
  expect(plan).toHaveAttribute('aria-pressed', 'true');
  expect(plan).toHaveAttribute('aria-current', 'true');

  const files = screen.getByRole('button', { name: /Archivos locales/ });
  expect(files).toHaveAttribute('aria-pressed', 'false');

  fireEvent.click(plan);
  expect(onPlan).toHaveBeenCalledTimes(1);
  fireEvent.click(files);
  expect(onFiles).toHaveBeenCalledTimes(1);
});

it('los comandos no llevan estado de panel', () => {
  render(
    <I18nProvider>
      <TaskBar items={[{ id: 'manual', labelKey: 'ManualOpen', icon: 'manual', onActivate: vi.fn() }]} />
    </I18nProvider>,
  );

  expect(screen.getByRole('button', { name: /Manual de usuario/ })).not.toHaveAttribute('aria-pressed');
});
