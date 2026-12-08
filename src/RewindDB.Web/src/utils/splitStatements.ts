export interface DebugStatement {
  text: string;
  /** Línea (1-based) donde empieza la sentencia en el documento. */
  startLine: number;
}

/**
 * UC-31: división aproximada para depurar por pasos. Respeta literales con
 * comillas simples, comentarios de línea/bloque y separadores GO en su propia
 * línea. La ejecución real la sigue separando el servidor por motor.
 */
export function splitStatements(script: string): DebugStatement[] {
  const statements: DebugStatement[] = [];
  let start = 0;
  let i = 0;
  let inSingle = false;
  let inLineComment = false;
  let inBlockComment = false;

  function flush(end: number) {
    const raw = script.slice(start, end);
    const text = raw.trim();
    const sinComentarios = text
      .replace(/--[^\n]*/g, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/;/g, '')
      .trim();
    if (!text || !sinComentarios) return;
    const offset = raw.search(/\S/);
    const from = start + (offset < 0 ? 0 : offset);
    statements.push({
      text,
      startLine: script.slice(0, from).split('\n').length,
    });
  }

  while (i < script.length) {
    const ch = script[i];
    const next = script[i + 1] ?? '';

    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      i += 1;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i += 2;
        continue;
      }
      i += 1;
      continue;
    }
    if (inSingle) {
      if (ch === "'") {
        if (next === "'") {
          i += 2;
          continue;
        }
        inSingle = false;
      }
      i += 1;
      continue;
    }

    if (i === 0 || script[i - 1] === '\n') {
      const eol = script.indexOf('\n', i);
      const line = script.slice(i, eol < 0 ? script.length : eol);
      if (/^\s*GO\s*$/i.test(line)) {
        flush(i);
        i = eol < 0 ? script.length : eol + 1;
        start = i;
        continue;
      }
    }

    if (ch === "'") {
      inSingle = true;
      i += 1;
      continue;
    }
    if (ch === '-' && next === '-') {
      inLineComment = true;
      i += 2;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      i += 2;
      continue;
    }
    if (ch === ';') {
      flush(i + 1);
      i += 1;
      start = i;
      continue;
    }
    i += 1;
  }

  flush(script.length);
  return statements;
}
