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

// jsdom no tiene ResizeObserver: flexlayout (UC-45c) lo usa al montar y al
// redimensionar; sin stub el árbol entero no se renderiza en tests.
if (typeof globalThis.ResizeObserver !== 'function') {
  // flexlayout no renderiza contenido hasta que el observer dispara con un
  // tamaño > 0, así que el stub dispara al observar.
  globalThis.ResizeObserver = class ResizeObserver {
    private readonly callback: ResizeObserverCallback;

    constructor(callback: ResizeObserverCallback) {
      this.callback = callback;
    }

    observe(target: Element): void {
      const entry = {
        target,
        contentRect: { width: 1200, height: 800, x: 0, y: 0, top: 0, left: 0, bottom: 800, right: 1200, toJSON: () => ({}) },
        borderBoxSize: [{ inlineSize: 1200, blockSize: 800 }],
        contentBoxSize: [{ inlineSize: 1200, blockSize: 800 }],
        devicePixelContentBoxSize: [{ inlineSize: 1200, blockSize: 800 }],
      } as unknown as ResizeObserverEntry;
      this.callback([entry], this as unknown as ResizeObserver);
    }

    unobserve(): void { /* stub jsdom */ }
    disconnect(): void { /* stub jsdom */ }
  } as unknown as typeof ResizeObserver;
}

// jsdom mide todo 0x0: flexlayout (UC-45c) no pinta contenidos sin un tamaño
// de contenedor > 0. Sólo su raíz (y nuestro contenedor) reciben rect fijo.
function isDockContainer(el: Element): boolean {
  return el.classList?.contains('flexlayout__layout') || el.classList?.contains('dock-area');
}

for (const prop of ['clientWidth', 'offsetWidth'] as const) {
  Object.defineProperty(HTMLElement.prototype, prop, {
    configurable: true,
    get() { return isDockContainer(this) ? 1200 : 0; },
  });
}
for (const prop of ['clientHeight', 'offsetHeight'] as const) {
  Object.defineProperty(HTMLElement.prototype, prop, {
    configurable: true,
    get() { return isDockContainer(this) ? 800 : 0; },
  });
}

const originalGetBoundingClientRect = Element.prototype.getBoundingClientRect;
Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
  if (isDockContainer(this)) {
    return {
      x: 0, y: 0, width: 1200, height: 800,
      top: 0, left: 0, bottom: 800, right: 1200,
      toJSON: () => ({}),
    } as DOMRect;
  }
  return originalGetBoundingClientRect.call(this);
};
