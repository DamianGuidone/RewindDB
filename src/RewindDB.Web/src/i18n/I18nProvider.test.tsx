import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { I18nProvider, interpolate, monacoThemeFor, useI18n } from './I18nProvider';

function Probe() {
  const { t, culture, setCulture, highContrast, setHighContrast, theme, setTheme } = useI18n();
  return (
    <>
      <p data-testid="titulo">{t('WebSourceTitle')}</p>
      <p data-testid="interpolado">{t('WebMaterialized', [2, 'salida'])}</p>
      <span data-testid="cultura">{culture}</span>
      <span data-testid="contraste">{String(highContrast)}</span>
      <span data-testid="tema">{theme}</span>
      <button type="button" onClick={() => setCulture('en')}>en</button>
      <button type="button" onClick={() => setHighContrast(true)}>contrast</button>
      <button type="button" onClick={() => setTheme('light')}>light</button>
    </>
  );
}

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-contrast');
  document.documentElement.removeAttribute('data-theme');
});

it('cambia idioma y contraste en caliente sin recargar', () => {
  render(<I18nProvider><Probe /></I18nProvider>);

  expect(screen.getByTestId('titulo')).toHaveTextContent('Origen de scripts');
  expect(screen.getByTestId('cultura')).toHaveTextContent('es');
  expect(document.documentElement.lang).toBe('es-AR');

  fireEvent.click(screen.getByRole('button', { name: 'en' }));
  expect(screen.getByTestId('titulo')).toHaveTextContent('Script source');
  expect(screen.getByTestId('interpolado')).toHaveTextContent('Materialized 2 scripts into salida.');
  expect(screen.getByTestId('cultura')).toHaveTextContent('en');
  expect(document.documentElement.lang).toBe('en');
  expect(localStorage.getItem('rewinddb.culture')).toBe('en');

  fireEvent.click(screen.getByRole('button', { name: 'contrast' }));
  expect(document.documentElement.dataset.contrast).toBe('high');
  expect(screen.getByTestId('contraste')).toHaveTextContent('true');
});

it('UC-47: migra el contraste previo a high y persiste el theme claro', () => {
  localStorage.setItem('rewinddb.contrast', 'high');
  render(<I18nProvider><Probe /></I18nProvider>);

  expect(screen.getByTestId('tema')).toHaveTextContent('high');
  expect(document.documentElement.dataset.theme).toBe('high');
  expect(screen.getByTestId('contraste')).toHaveTextContent('true');

  fireEvent.click(screen.getByRole('button', { name: 'light' }));
  expect(screen.getByTestId('tema')).toHaveTextContent('light');
  expect(document.documentElement.dataset.theme).toBe('light');
  expect(document.documentElement.dataset.contrast).toBe('normal');
  expect(screen.getByTestId('contraste')).toHaveTextContent('false');
  expect(localStorage.getItem('rewinddb.theme')).toBe('light');
});

it('tema claro suave: Monaco usa rewinddb-light, nunca el vs blanco puro', () => {
  expect(monacoThemeFor('light')).toBe('rewinddb-light');
  expect(monacoThemeFor('light')).not.toBe('vs');
  expect(monacoThemeFor('dark')).toBe('vs-dark');
  expect(monacoThemeFor('high')).toBe('hc-black');
});

it('interpola parametros nombrados, posicionales y con formato', () => {
  expect(interpolate('Hola {name}', { name: 'Ana' })).toBe('Hola Ana');
  expect(interpolate('Tiempo {0:F2}', [1.5])).toBe('Tiempo 1.50');
  expect(interpolate('Sin parametros {0}')).toBe('Sin parametros {0}');
});
