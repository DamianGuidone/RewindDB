const MULTIWORD_KEYWORDS = [
  'group by', 'order by', 'primary key', 'foreign key',
  'left join', 'right join', 'inner join', 'outer join', 'insert into', 'delete from',
];

const KEYWORDS = [
  'select', 'from', 'where', 'update', 'set', 'values', 'join', 'on', 'having', 'limit',
  'offset', 'create', 'alter', 'drop', 'table', 'view', 'index', 'sequence', 'not', 'null',
  'default', 'begin', 'commit', 'rollback', 'transaction', 'grant', 'revoke', 'union', 'all',
  'as', 'and', 'or', 'in', 'is', 'between', 'distinct', 'case', 'when', 'then', 'else', 'end',
  'into', 'with', 'returning', 'explain', 'analyze', 'truncate', 'merge', 'using',
];

const LINE_CLAUSES = [
  'FROM', 'WHERE', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT',
  'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'JOIN', 'VALUES', 'SET',
];

/**
 * Formato SQL conservador (UC-21): protege strings y comentarios, pasa keywords a
 * mayúsculas, pone las cláusulas principales en su propia línea y normaliza espacios.
 * No reordena ni reescribe la semántica: es presentación, no un parser.
 */
export function formatSql(sql: string): string {
  const protectedParts: string[] = [];
  const code = sql.replace(
    /(--.*$)|(\/\*[\s\S]*?\*\/)|('(?:[^']|'')*')/gm,
    (match) => {
      protectedParts.push(match);
      return `\u0000${protectedParts.length - 1}\u0000`;
    },
  );

  let out = code.replace(new RegExp(`\\b(${MULTIWORD_KEYWORDS.join('|')})\\b`, 'gi'), (m) => m.toUpperCase());
  out = out.replace(new RegExp(`\\b(${KEYWORDS.join('|')})\\b`, 'gi'), (m) => m.toUpperCase());
  out = out.replace(new RegExp(`\\s+(${LINE_CLAUSES.join('|')})\\b`, 'g'), '\n$1');
  out = out.replace(/;\s*/g, ';\n');
  out = out.replace(/,[^\S\n]+/g, ', ');
  out = out.replace(/[^\S\n]{2,}/g, ' ');
  out = out.replace(/[ \t]+\n/g, '\n');
  out = out.replace(/\n{3,}/g, '\n\n');
  out = out.replace(/\u0000(\d+)\u0000/g, (_match, index: string) => protectedParts[Number(index)]);

  return `${out.trim()}\n`;
}
