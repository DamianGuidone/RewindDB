import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { I18nProvider } from '../i18n/I18nProvider';
import { DockPanel } from './DockPanel';

function renderPanel(overrides: Partial<Parameters<typeof DockPanel>[0]> = {}) {
  const props = {
    panelId: 'plan',
    asTabPanel: true,
    title: 'Plan',
    icon: 'plan' as const,
    zone: 'right' as const,
    open: true,
    pinned: true,
    width: 460,
    onOpenChange: vi.fn(),
    onPinnedChange: vi.fn(),
    onWidthChange: vi.fn(),
    children: <p>Contenido del panel</p>,
    ...overrides,
  };
  render(
    <I18nProvider>
      <DockPanel {...props} />
    </I18nProvider>,
  );
  return props;
}

it('abierto muestra header, badge y contenido', () => {
  renderPanel({ badge: '2 de 2' });

  expect(screen.getByRole('tabpanel', { name: 'Plan' })).toBeInTheDocument();
  expect(screen.getByText('Contenido del panel')).toBeInTheDocument();
  expect(screen.getByText('2 de 2')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Contraer panel' })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('button', { name: 'Auto-ocultar panel' })).toHaveAttribute('aria-pressed', 'true');
});

it('contraer y fijar avisan al shell', () => {
  const props = renderPanel();

  fireEvent.click(screen.getByRole('button', { name: 'Contraer panel' }));
  expect(props.onOpenChange).toHaveBeenCalledWith(false);

  fireEvent.click(screen.getByRole('button', { name: 'Auto-ocultar panel' }));
  expect(props.onPinnedChange).toHaveBeenCalledWith(false);
});

it('contraído muestra la tira y expandir reabre', () => {
  const props = renderPanel({ open: false });

  expect(screen.queryByText('Contenido del panel')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Expandir panel' }));
  expect(props.onOpenChange).toHaveBeenCalledWith(true);
});

it('auto-oculto se asoma con peek al entrar el mouse', () => {
  renderPanel({ open: false, pinned: false });

  const stripButton = screen.getByRole('button', { name: 'Expandir panel' });
  fireEvent.pointerEnter(stripButton.closest('.dock-strip') as HTMLElement);

  expect(screen.getByText('Contenido del panel')).toBeInTheDocument();
});

it('redimensiona con teclado desde el separador', () => {
  const props = renderPanel();

  const separator = screen.getByRole('separator', { name: 'Redimensionar panel Plan' });
  // Zona derecha: ArrowLeft agranda, ArrowRight achica.
  fireEvent.keyDown(separator, { key: 'ArrowLeft' });
  expect(props.onWidthChange).toHaveBeenCalledWith(476);

  fireEvent.doubleClick(separator);
  expect(props.onWidthChange).toHaveBeenCalledWith(460);
});
