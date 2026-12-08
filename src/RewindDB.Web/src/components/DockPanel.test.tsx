import { act, fireEvent, render, screen } from '@testing-library/react';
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

it('el botón flotante desancla con un rectángulo por defecto acotado', () => {
  const onFloatingChange = vi.fn();
  renderPanel({ onFloatingChange });

  fireEvent.click(screen.getByRole('button', { name: 'Desanclar (flotante)' }));

  expect(onFloatingChange).toHaveBeenCalledTimes(1);
  const rect = onFloatingChange.mock.calls[0][0] as { x: number; y: number; width: number; height: number };
  expect(rect.width).toBe(460);
  expect(rect.height).toBe(340);
  expect(rect.x).toBeGreaterThanOrEqual(0);
  expect(rect.y).toBeGreaterThanOrEqual(0);
});

it('flotante se renderiza como ventana fija y anclar avisa null', () => {
  const onFloatingChange = vi.fn();
  renderPanel({ floating: { x: 120, y: 90, width: 420, height: 300 }, onFloatingChange });

  const panel = screen.getByRole('tabpanel', { name: 'Plan' });
  expect(panel).toHaveClass('dock-floating');
  expect(panel.style.left).toBe('120px');
  expect(panel.style.top).toBe('90px');
  expect(panel.style.width).toBe('420px');
  expect(panel.style.height).toBe('300px');
  expect(screen.getByRole('button', { name: 'Anclar panel' })).toHaveAttribute('aria-pressed', 'true');

  fireEvent.click(screen.getByRole('button', { name: 'Anclar panel' }));
  expect(onFloatingChange).toHaveBeenCalledWith(null);
});

it('arrastrar el título mueve la ventana flotante y persiste al soltar', () => {
  const onFloatingChange = vi.fn();
  renderPanel({ floating: { x: 100, y: 80, width: 400, height: 300 }, onFloatingChange });

  const heading = screen.getByRole('heading', { name: 'Plan' });
  // jsdom no traslada clientX en fireEvent.pointer* sobre window: MouseEvent reales.
  act(() => {
    heading.dispatchEvent(new MouseEvent('pointerdown', { clientX: 150, clientY: 100, bubbles: true }));
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 250, clientY: 170, bubbles: true }));
    window.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
  });

  expect(onFloatingChange).toHaveBeenCalledWith({ x: 200, y: 150, width: 400, height: 300 });
});

it('la esquina redimensiona la ventana flotante y persiste al soltar', () => {
  const onFloatingChange = vi.fn();
  renderPanel({ floating: { x: 100, y: 80, width: 400, height: 300 }, onFloatingChange });

  const corner = screen.getByRole('separator', { name: 'Redimensionar panel Plan' });
  act(() => {
    corner.dispatchEvent(new MouseEvent('pointerdown', { clientX: 500, clientY: 380, bubbles: true }));
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 560, clientY: 420, bubbles: true }));
    window.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
  });

  expect(onFloatingChange).toHaveBeenCalledWith({ x: 100, y: 80, width: 460, height: 340 });
});

it('flotante aplica z-index y marca activa', () => {
  renderPanel({ floating: { x: 10, y: 10, width: 400, height: 300 }, zIndex: 37, floatingActive: true });

  const panel = screen.getByRole('tabpanel', { name: 'Plan' });
  expect(panel).toHaveClass('dock-floating-active');
  expect(panel.style.zIndex).toBe('37');
});

it('tocar o enfocar la ventana flotante la trae al frente', () => {
  const onBringToFront = vi.fn();
  renderPanel({ floating: { x: 10, y: 10, width: 400, height: 300 }, onBringToFront });

  fireEvent.pointerDown(screen.getByText('Contenido del panel'));
  expect(onBringToFront).toHaveBeenCalledTimes(1);

  fireEvent.focusIn(screen.getByText('Contenido del panel'));
  expect(onBringToFront).toHaveBeenCalledTimes(2);
});

it('doble clic en el título ancla la ventana flotante', () => {
  const onFloatingChange = vi.fn();
  renderPanel({ floating: { x: 10, y: 10, width: 400, height: 300 }, onFloatingChange });

  fireEvent.doubleClick(screen.getByRole('heading', { name: 'Plan' }));
  expect(onFloatingChange).toHaveBeenCalledWith(null);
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
