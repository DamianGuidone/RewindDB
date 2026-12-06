import { useI18n } from '../i18n/I18nProvider';
import { useEffect } from 'react';
import { DiffEditor, Editor } from '@monaco-editor/react';
import { registerSql } from './monacoSetup';

export interface MonacoViewProps {
  value: string;
  original?: string;
  keywords: readonly string[];
  readOnly?: boolean;
  onChange?: (value: string) => void;
}

/** Vista real de Monaco: diff contra el rollback cuando hay contenido original. */
export default function MonacoView({ value, original, keywords, readOnly, onChange }: MonacoViewProps) {
  const { highContrast } = useI18n();
  useEffect(() => registerSql(keywords), [keywords]);

  const options = {
    automaticLayout: true,
    fontSize: 13,
    minimap: { enabled: true },
    readOnly: readOnly ?? onChange === undefined,
    scrollBeyondLastLine: false,
  };

  if (original !== undefined) {
    return (
      <DiffEditor
        height="420px"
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
      theme={highContrast ? 'hc-black' : 'vs-dark'}
      options={options}
    />
  );
}
