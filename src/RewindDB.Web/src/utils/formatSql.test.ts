import { expect, it } from 'vitest';
import { formatSql } from './formatSql';

it('pone keywords en mayúsculas y cláusulas en su línea', () => {
  const formatted = formatSql('select id, name from personas where edad > 18 and activo = 1 order by nombre;');

  expect(formatted).toContain('SELECT id, name');
  expect(formatted).toContain('\nFROM personas');
  expect(formatted).toContain('\nWHERE edad > 18 AND activo = 1');
  expect(formatted).toContain('\nORDER BY nombre;');
});

it('no toca strings ni comentarios', () => {
  const formatted = formatSql("select '-- from where' as nota from t -- select de aca\nwhere x = 'it''s from'");

  expect(formatted).toContain("'-- from where'");
  expect(formatted).toContain('-- select de aca');
  expect(formatted).toContain("'it''s from'");
});

it('separa sentencias con punto y coma', () => {
  const formatted = formatSql('insert into t values (1);update t set x = 2;');

  expect(formatted).toContain('INSERT INTO t\nVALUES (1);\nUPDATE t');
  expect(formatted).toContain('\nSET x = 2;');
});
