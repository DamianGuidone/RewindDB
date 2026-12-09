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

/** Tema claro propio ("papel suave"): el fondo `editor.background` es la
 * superficie más grande de la GUI; el `vs` integrado es blanco puro (#fff).
 * Hereda de `vs` y recolorea fondo, texto, línea actual, selección y gutter
 * para acompañar la paleta clara sin encandilar (texto ~9.7:1, AAA). */
export const REWINDDB_LIGHT_THEME = 'rewinddb-light';
monaco.editor.defineTheme(REWINDDB_LIGHT_THEME, {
  base: 'vs',
  inherit: true,
  rules: [
    { token: 'keyword', foreground: '2B5FC7', fontStyle: 'bold' },
    { token: 'comment', foreground: '7A8798', fontStyle: 'italic' },
    { token: 'number', foreground: '9A5B13' },
    { token: 'string', foreground: '1E7A46' },
    { token: 'delimiter', foreground: '5B6B7F' },
    { token: 'identifier', foreground: '33404F' },
  ],
  colors: {
    'editor.background': '#F4F6F8',
    'editor.foreground': '#33404F',
    'editor.lineHighlightBackground': '#E9EEF3',
    'editorLineNumber.foreground': '#8A97A8',
    'editorLineNumber.activeForeground': '#55677C',
    'editorCursor.foreground': '#2B5FC7',
    'editor.selectionBackground': '#C9D9F2',
    'editor.inactiveSelectionBackground': '#DCE6F2',
    'editorWhitespace.foreground': '#C6D0DC',
    'editorIndentGuide.background1': '#E2E8EF',
    'editorIndentGuide.activeBackground1': '#C4D0DE',
    'editorGutter.background': '#F4F6F8',
    'minimap.background': '#F4F6F8',
    'editorWidget.background': '#FBFCFD',
    'editorWidget.border': '#BFCBD9',
  },
});

const standardKeywords = [
  'select', 'insert', 'update', 'delete', 'from', 'where', 'join', 'left', 'right', 'inner',
  'outer', 'on', 'group', 'by', 'order', 'having', 'limit', 'offset', 'create', 'alter', 'drop',
  'table', 'view', 'index', 'sequence', 'primary', 'foreign', 'key', 'not', 'null', 'default',
  'begin', 'commit', 'rollback', 'transaction', 'grant', 'revoke', 'union', 'all', 'as', 'and',
  'or', 'in', 'is', 'between', 'distinct', 'case', 'when', 'then', 'else', 'end', 'values',
  'into', 'set', 'with', 'returning', 'explain', 'analyze', 'truncate', 'merge', 'using',
];

let registered = false;
let currentKeywords: string[] = [];

/** Registra el dialecto SQL y aplica las palabras clave del motor elegido. */
export function registerSql(keywords: readonly string[]): void {
  currentKeywords = Array.from(new Set([...standardKeywords, ...keywords.map((word) => word.toLowerCase())]));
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
    // UC-21: completado con keywords del motor (actualizable) + snippets básicos.
    monaco.languages.registerCompletionItemProvider('sql', {
      provideCompletionItems: (model, position) => {
        const word = model.getWordUntilPosition(position);
        const range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn,
        };
        const { CompletionItemKind, CompletionItemInsertTextRule } = monaco.languages;
        const snippets = [
          ['select-from', 'SELECT $1\nFROM $2\nWHERE $3;'],
          ['insert-into', 'INSERT INTO $1 ($2)\nVALUES ($3);'],
          ['update-set', 'UPDATE $1\nSET $2\nWHERE $3;'],
          ['delete-from', 'DELETE FROM $1\nWHERE $2;'],
          ['create-table', 'CREATE TABLE $1 (\n  id $2 PRIMARY KEY${3:,\n  } $4\n);'],
        ].map(([label, insertText]) => ({
          label,
          kind: CompletionItemKind.Snippet,
          insertText,
          insertTextRules: CompletionItemInsertTextRule.InsertAsSnippet,
          range,
        }));
        const keywordItems = currentKeywords.map((keyword) => ({
          label: keyword.toUpperCase(),
          kind: CompletionItemKind.Keyword,
          insertText: keyword.toUpperCase(),
          range,
        }));
        return { suggestions: [...keywordItems, ...snippets] };
      },
    });
    registered = true;
  }

  monaco.languages.setMonarchTokensProvider('sql', {
    ignoreCase: true,
    keywords: currentKeywords,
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
