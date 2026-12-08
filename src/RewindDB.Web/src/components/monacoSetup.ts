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
