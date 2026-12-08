import { expect, it } from 'vitest';
import { splitStatements } from './splitStatements';

it('separa por punto y coma conservando la línea de inicio', () => {
  const statements = splitStatements('SELECT 1;\nSELECT 2;\n\nSELECT 3');

  expect(statements.map((s) => s.text)).toEqual(['SELECT 1;', 'SELECT 2;', 'SELECT 3']);
  expect(statements.map((s) => s.startLine)).toEqual([1, 2, 4]);
});

it('no corta dentro de literales ni comentarios', () => {
  const statements = splitStatements("SELECT ';'; -- ;\nSELECT 'it''s;ok'; /* ; */ SELECT 2;");

  expect(statements).toHaveLength(3);
  expect(statements[1].text).toContain("'it''s;ok'");
});

it('respeta separadores GO en su propia línea', () => {
  const statements = splitStatements('SELECT 1\nGO\nSELECT 2\nGO');

  expect(statements.map((s) => s.text)).toEqual(['SELECT 1', 'SELECT 2']);
});

it('descarta fragmentos vacíos', () => {
  expect(splitStatements(' ;\n\n -- solo un comentario\n')).toEqual([]);
  expect(splitStatements('')).toEqual([]);
});
