import { lazy, Suspense } from 'react';

const MonacoView = lazy(() => import('./MonacoView'));

export interface SqlEditorProps {
  value: string;
  original?: string;
  keywords?: readonly string[];
  onChange?: (value: string) => void;
  /** UC-30: texto seleccionado en el editor (ejecutar selección / rollback desde selección). */
  onSelectionChange?: (text: string) => void;
  /** UC-31: línea actual del debug paso a paso (sólo Monaco real). */
  currentLine?: number | null;
  label?: string;
  fontSize?: number;
  wordWrap?: boolean;
  minimap?: boolean;
}

/**
 * Editor de scripts. Monaco se carga de forma diferida para que el bundle
 * inicial y las pruebas (jsdom, sin layout) no dependan de él. En tests se
 * usa un textarea accesible con el mismo contrato.
 */
export function SqlEditor({ value, original, keywords = [], onChange, onSelectionChange, currentLine, label, fontSize, wordWrap, minimap }: SqlEditorProps) {
  function reportSelection(target: HTMLTextAreaElement) {
    const { selectionStart, selectionEnd } = target;
    onSelectionChange?.(
      selectionStart !== null && selectionEnd !== null && selectionEnd > selectionStart
        ? target.value.slice(selectionStart, selectionEnd)
        : '',
    );
  }

  const fallback = (
    <textarea
      className="sql-fallback"
      aria-label={label ?? 'Contenido del script'}
      value={value}
      readOnly={onChange === undefined}
      onChange={(event) => { onChange?.(event.target.value); reportSelection(event.currentTarget); }}
      onSelect={(event) => reportSelection(event.currentTarget)}
      onClick={(event) => reportSelection(event.currentTarget)}
      onKeyUp={(event) => reportSelection(event.currentTarget)}
    />
  );

  if (import.meta.env.VITEST) return fallback;

  return (
    <Suspense fallback={fallback}>
      <MonacoView
        value={value}
        original={original}
        keywords={keywords}
        onChange={onChange}
        onSelectionChange={onSelectionChange}
        currentLine={currentLine}
        fontSize={fontSize}
        wordWrap={wordWrap}
        minimap={minimap}
      />
    </Suspense>
  );
}
