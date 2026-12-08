import { lazy, Suspense } from 'react';

const MonacoView = lazy(() => import('./MonacoView'));

export interface SqlEditorProps {
  value: string;
  original?: string;
  keywords?: readonly string[];
  onChange?: (value: string) => void;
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
export function SqlEditor({ value, original, keywords = [], onChange, label, fontSize, wordWrap, minimap }: SqlEditorProps) {
  const fallback = (
    <textarea
      className="sql-fallback"
      aria-label={label ?? 'Contenido del script'}
      value={value}
      readOnly={onChange === undefined}
      onChange={(event) => onChange?.(event.target.value)}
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
        fontSize={fontSize}
        wordWrap={wordWrap}
        minimap={minimap}
      />
    </Suspense>
  );
}
