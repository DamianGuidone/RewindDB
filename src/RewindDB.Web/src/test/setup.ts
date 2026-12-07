import '@testing-library/jest-dom/vitest';

// jsdom reporta en-US por defecto; los tests arrancan en es-AR como la app real.
Object.defineProperty(navigator, 'language', { configurable: true, value: 'es-AR' });
