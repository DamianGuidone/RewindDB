import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ResizeHandle } from './ResizeHandle';

it('el panel inferior crece al arrastrar hacia arriba', () => {
  const onChange = vi.fn();
  render(
    <ResizeHandle
      orientation="horizontal"
      value={280}
      min={100}
      max={500}
      label="Panel inferior"
      onChange={onChange}
    />,
  );

  const handle = screen.getByRole('separator', { name: 'Panel inferior' });
  handle.dispatchEvent(new MouseEvent('pointerdown', { clientY: 300, bubbles: true }));
  window.dispatchEvent(new MouseEvent('pointermove', { clientY: 250 }));
  window.dispatchEvent(new MouseEvent('pointerup'));

  expect(onChange).toHaveBeenCalledWith(330);
});

it('la barra lateral crece al arrastrar hacia la derecha', () => {
  const onChange = vi.fn();
  render(
    <ResizeHandle
      orientation="vertical"
      value={280}
      min={100}
      max={500}
      label="Barra lateral"
      onChange={onChange}
    />,
  );

  const handle = screen.getByRole('separator', { name: 'Barra lateral' });
  handle.dispatchEvent(new MouseEvent('pointerdown', { clientX: 200, bubbles: true }));
  window.dispatchEvent(new MouseEvent('pointermove', { clientX: 250 }));
  window.dispatchEvent(new MouseEvent('pointerup'));

  expect(onChange).toHaveBeenCalledWith(330);
});

it('ArrowUp aumenta la altura del panel inferior', () => {
  const onChange = vi.fn();
  render(
    <ResizeHandle
      orientation="horizontal"
      value={280}
      min={100}
      max={500}
      label="Panel inferior"
      onChange={onChange}
    />,
  );

  fireEvent.keyDown(screen.getByRole('separator'), { key: 'ArrowUp' });
  expect(onChange).toHaveBeenCalledWith(296);
});
