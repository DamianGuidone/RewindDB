import * as monaco from 'monaco-editor/esm/vs/editor/editor.api';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import { loader } from '@monaco-editor/react';

/** Monaco se sirve desde el propio bundle: la GUI debe funcionar sin CDN. */
declare global {
  interface Window {
    MonacoEnvironment?: { getWorker: () => Worker };
  }
}

window.MonacoEnvironment = { getWorker: () => new EditorWorker() };
loader.config({ monaco });

const standardKeywords = [
  'select', 'insert', 'update', 'delete', 'from', 'where', 'join', 'left', 'right', 'inner',
  'outer', 'on', 'group', 'by', 'order', 'having', 'limit', 'offset', 'create', 'alter', 'drop',
  'table', 'view', 'index', 'sequence', 'primary', 'foreign', 'key', 'not', 'null', 'default',
  'begin', 'commit', 'rollback', 'transaction', 'grant', 'revoke', 'union', 'all', 'as', 'and',
  'or', 'in', 'is', 'between', 'distinct', 'case', 'when', 'then', 'else', 'end', 'values',
  'into', 'set', 'with', 'returning', 'explain', 'analyze', 'truncate', 'merge', 'using',
];

let registered = false;

/** Registra el dialecto SQL y aplica las palabras clave del motor elegido. */
export function registerSql(keywords: readonly string[]): void {
  if (!registered) {
    monaco.languages.register({ id: 'sql', extensions: ['.sql'] });
    monaco.languages.setLanguageConfiguration('sql', {
      comments: { lineComment: '--', blockComment: ['/*', '*/'] },
      brackets: [
        ['(', ')'],
        ['[', ']'],
      ],
      autoClosingPairs: [
        { open: '(', close: ')' },
        { open: '[', close: ']' },
        { open: "'", close: "'" },
      ],
    });
    registered = true;
  }

  monaco.languages.setMonarchTokensProvider('sql', {
    ignoreCase: true,
    keywords: Array.from(new Set([...standardKeywords, ...keywords.map((word) => word.toLowerCase())])),
    tokenizer: {
      root: [
        [/[a-zA-Z_][\w$]*/, { cases: { '@keywords': 'keyword', '@default': 'identifier' } }],
        [/--.*$/, 'comment'],
        [/\/\*/, 'comment', '@comment'],
        [/\d+(\.\d+)?/, 'number'],
        [/'([^']|'')*'/, 'string'],
        [/[;,.()\[\]]/, 'delimiter'],
      ],
      comment: [
        [/[^/*]+/, 'comment'],
        [/\*\//, 'comment', '@pop'],
        [/[/*]/, 'comment'],
      ],
    },
  });
}
