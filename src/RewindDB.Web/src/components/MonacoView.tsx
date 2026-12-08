import { useI18n } from '../i18n/I18nProvider';
import { useEffect, useRef } from 'react';
import { DiffEditor, Editor } from '@monaco-editor/react';
import { registerSql } from './monacoSetup';

export interface MonacoViewProps {
  value: string;
  original?: string;
  keywords: readonly string[];
  readOnly?: boolean;
  onChange?: (value: string) => void;
  /** UC-30: avisa el texto seleccionado (sólo en el editor simple, no en diff). */
  onSelectionChange?: (text: string) => void;
  /** Preferencias del editor (UC-17), persistidas por el shell. */
  fontSize?: number;
  wordWrap?: boolean;
  minimap?: boolean;
}

/** Vista real de Monaco: diff contra el rollback cuando hay contenido original. */
export default function MonacoView({
  value, original, keywords, readOnly, onChange, onSelectionChange,
  fontSize = 13, wordWrap = false, minimap = true,
}: MonacoViewProps) {
  const { highContrast } = useI18n();
  useEffect(() => registerSql(keywords), [keywords]);
  const selectionRef = useRef(onSelectionChange);
  selectionRef.current = onSelectionChange;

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
      <DiffEditor
        height="320px"
        language="sql"
        original={original}
        modified={value}
        theme={highContrast ? 'hc-black' : 'vs-dark'}
        options={{ ...options, renderSideBySide: true }}
      />
    );
  }

  return (
    <Editor
      height="420px"
      language="sql"
      value={value}
      onChange={(next) => onChange?.(next ?? '')}
      onMount={(editor) => {
        editor.onDidChangeCursorSelection(() => {
          const selection = editor.getSelection();
          const model = editor.getModel();
          selectionRef.current?.(
            selection && model ? model.getValueInRange(selection) : '',
          );
        });
      }}
      theme={highContrast ? 'hc-black' : 'vs-dark'}
      options={options}
    />
  );
}
