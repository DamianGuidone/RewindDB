import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';

export interface ResizeHandleProps {
  orientation: 'vertical' | 'horizontal';
  value: number;
  min: number;
  max: number;
  label: string;
  onChange: (value: number) => void;
  /** UC-38a: panel a la derecha — arrastrar a la izquierda lo agranda. */
  invert?: boolean;
  /** UC-38a: doble clic para restaurar el valor por defecto. */
  onReset?: () => void;
}

/** Separador redimensionable con arrastre y soporte de teclado. */
export function ResizeHandle({ orientation, value, min, max, label, onChange, invert = false, onReset }: ResizeHandleProps) {
  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    event.preventDefault();
    const start = orientation === 'vertical' ? event.clientX : event.clientY;
    const initial = value;

    const move = (next: PointerEvent) => {
      const raw = (orientation === 'vertical' ? next.clientX : next.clientY) - start;
      // El panel inferior crece al arrastrar hacia arriba; la barra lateral,
      // al arrastrar hacia la derecha (o hacia la izquierda si va a la derecha).
      const delta = orientation === 'vertical' ? raw : -raw;
      onChange(Math.min(max, Math.max(min, initial + (invert ? -delta : delta))));
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const decrease = invert
      ? orientation === 'vertical' ? 'ArrowRight' : 'ArrowUp'
      : orientation === 'vertical' ? 'ArrowLeft' : 'ArrowDown';
    const increase = invert
      ? orientation === 'vertical' ? 'ArrowLeft' : 'ArrowDown'
      : orientation === 'vertical' ? 'ArrowRight' : 'ArrowUp';
    if (event.key === decrease) onChange(Math.max(min, value - 16));
    else if (event.key === increase) onChange(Math.min(max, value + 16));
    else return;
    event.preventDefault();
  }

  return (
    <div
      role="separator"
      aria-orientation={orientation}
      aria-label={label}
      aria-valuenow={value}
      tabIndex={0}
      className={`resize-handle ${orientation}`}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onDoubleClick={onReset ? () => onReset() : undefined}
    />
  );
}
