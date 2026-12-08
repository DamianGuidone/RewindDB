import '@testing-library/jest-dom/vitest';

// jsdom reporta en-US por defecto; los tests arrancan en es-AR como la app real.
Object.defineProperty(navigator, 'language', { configurable: true, value: 'es-AR' });

// jsdom no implementa elementFromPoint: el docking por arrastre lo necesita.
if (typeof document.elementFromPoint !== 'function') {
  Object.defineProperty(document, 'elementFromPoint', {
    configurable: true,
    value: () => null,
  });
}
