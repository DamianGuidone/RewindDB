import { useI18n } from '../i18n/I18nProvider';
import { useEffect, useRef } from 'react';
import { DiffEditor, Editor, type Monaco } from '@monaco-editor/react';
import type * as monacoEditor from 'monaco-editor';
import { registerSql } from './monacoSetup';

export interface MonacoViewProps {
  value: string;
  original?: string;
  keywords: readonly string[];
  readOnly?: boolean;
  onChange?: (value: string) => void;
  /** UC-30: avisa el texto seleccionado (sólo en el editor simple, no en diff). */
  onSelectionChange?: (text: string) => void;
  /** UC-31: línea actual de la depuración paso a paso (se resalta entera). */
  currentLine?: number | null;
  /** Preferencias del editor (UC-17), persistidas por el shell. */
  fontSize?: number;
  wordWrap?: boolean;
  minimap?: boolean;
}

/** Vista real de Monaco: diff contra el rollback cuando hay contenido original. */
export default function MonacoView({
  value, original, keywords, readOnly, onChange, onSelectionChange, currentLine,
  fontSize = 13, wordWrap = false, minimap = true,
}: MonacoViewProps) {
  const { theme } = useI18n();
  useEffect(() => registerSql(keywords), [keywords]);
  const selectionRef = useRef(onSelectionChange);
  selectionRef.current = onSelectionChange;
  const editorRef = useRef<monacoEditor.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const decorationsRef = useRef<string[]>([]);
  const currentLineRef = useRef<number | null>(currentLine ?? null);

  // UC-38b: el editor ocupa el alto disponible vía CSS (wrap flex:1 dentro
  // del shell flex) con automaticLayout de Monaco: sin medición manual.
  const wrapRef = useRef<HTMLDivElement | null>(null);

  function applyDebugLine() {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;
    const line = currentLineRef.current;
    decorationsRef.current = editor.deltaDecorations(
      decorationsRef.current,
      line
        ? [{
            range: new monaco.Range(line, 1, line, 1),
            options: { isWholeLine: true, className: 'debug-current-line' },
          }]
        : [],
    );
  }

  useEffect(() => {
    currentLineRef.current = currentLine ?? null;
    applyDebugLine();
    // applyDebugLine lee refs: sólo depende de la línea.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLine]);

  const options = {
    automaticLayout: true,
    fontSize,
    minimap: { enabled: minimap },
    wordWrap: wordWrap ? 'on' as const : 'off' as const,
    readOnly: readOnly ?? onChange === undefined,
    scrollBeyondLastLine: false,
  };

  if (original !== undefined) {
    return (
      <div className="monaco-wrap" ref={wrapRef}>
      <DiffEditor
        height="100%"
        language="sql"
        original={original}
        modified={value}
        theme={theme === 'high' ? 'hc-black' : theme === 'light' ? 'vs' : 'vs-dark'}
        options={{ ...options, renderSideBySide: true }}
      />
      </div>
    );
  }

  return (
    <div className="monaco-wrap" ref={wrapRef}>
    <Editor
      height="100%"
      language="sql"
      value={value}
      onChange={(next) => onChange?.(next ?? '')}
      onMount={(editor, monaco) => {
        editorRef.current = editor;
        monacoRef.current = monaco;
        applyDebugLine();
        editor.onDidChangeCursorSelection(() => {
          const selection = editor.getSelection();
          const model = editor.getModel();
          selectionRef.current?.(
            selection && model ? model.getValueInRange(selection) : '',
          );
        });
      }}
      theme={theme === 'high' ? 'hc-black' : theme === 'light' ? 'vs' : 'vs-dark'}
      options={options}
    />
    </div>
  );
}
