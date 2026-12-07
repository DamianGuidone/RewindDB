import { expect, it } from 'vitest';
import { snippetsForEngine, snippetEngines } from './catalog';

it('cubre los nueve motores con cuatro snippets cada uno', () => {
  expect(snippetEngines).toEqual([
    'postgresql',
    'sql-server',
    'sqlite',
    'mysql',
    'mariadb',
    'oracle',
    'duckdb',
    'cockroachdb',
    'firebird',
  ]);

  for (const engine of snippetEngines) {
    const snippets = snippetsForEngine(engine);
    expect(snippets).toHaveLength(4);
    expect(snippets.every((snippet) => snippet.engine === engine)).toBe(true);
    expect(snippets.some((snippet) => snippet.rollback)).toBe(true);
  }
});

it('devuelve vacío para un motor desconocido', () => {
  expect(snippetsForEngine('desconocido')).toEqual([]);
  expect(snippetsForEngine('')).toEqual([]);
});
