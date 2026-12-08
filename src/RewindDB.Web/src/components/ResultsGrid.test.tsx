import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { I18nProvider } from '../i18n/I18nProvider';
import { ResultsGrid } from './ResultsGrid';

afterEach(() => {
  vi.restoreAllMocks();
});

it('muestra encabezados, filas y NULL atenuado', () => {
  render(
    <I18nProvider>
      <ResultsGrid columns={['id', 'nombre']} rows={[[1, 'uno'], [2, null]]} />
    </I18nProvider>,
  );

  expect(screen.getByRole('columnheader', { name: 'id' })).toBeInTheDocument();
  expect(screen.getByRole('columnheader', { name: 'nombre' })).toBeInTheDocument();
  expect(screen.getByText('uno')).toBeInTheDocument();
  expect(screen.getByText('NULL')).toBeInTheDocument();
  expect(screen.getByText('2 fila(s)')).toBeInTheDocument();
});

it('copia el resultado como TSV con encabezados', async () => {
  const writeText = vi.fn(async () => undefined);
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });

  render(
    <I18nProvider>
      <ResultsGrid columns={['id', 'nombre']} rows={[[1, 'uno'], [2, null]]} />
    </I18nProvider>,
  );

  fireEvent.click(screen.getByRole('button', { name: 'Copiar TSV' }));
  expect(writeText).toHaveBeenCalledWith('id\tnombre\n1\tuno\n2\t');
});

it('sin columnas del backend usa nombres col1…colN', () => {
  render(
    <I18nProvider>
      <ResultsGrid rows={[['a', 'b']]} />
    </I18nProvider>,
  );

  expect(screen.getByRole('columnheader', { name: 'col1' })).toBeInTheDocument();
  expect(screen.getByRole('columnheader', { name: 'col2' })).toBeInTheDocument();
});
