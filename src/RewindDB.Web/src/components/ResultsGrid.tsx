import { useI18n } from '../i18n/I18nProvider';
import { Icon } from './Icons';

export type GridCell = string | number | boolean | null;

export interface ResultsGridProps {
  columns?: readonly string[] | null;
  rows: readonly (readonly GridCell[])[];
}

function plainCell(value: GridCell): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function csvCell(value: GridCell): string {
  const text = plainCell(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/**
 * Grilla estilo SSMS (UC-31): encabezados, numeraciÃ³n, NULL atenuado y
 * copia TSV/CSV del result set. Sin columnas del backend usa col1â€¦colN.
 */
export function ResultsGrid({ columns, rows }: ResultsGridProps) {
  const { t } = useI18n();
  const width = Math.max(columns?.length ?? 0, ...rows.map((row) => row.length), 0);
  const names = Array.from({ length: width }, (_, i) => columns?.[i] ?? `col${i + 1}`);

  function copy(delimiter: string, escape: (value: GridCell) => string) {
    const lines = [
      names.join(delimiter),
      ...rows.map((row) => names.map((_, i) => escape(row[i] ?? null)).join(delimiter)),
    ];
    void navigator.clipboard?.writeText(lines.join('\n')).catch(() => undefined);
  }

  return (
    <div className="results-grid">
      <div className="toolbar">
        <span role="status" className="note">{t('GridRowsCount', [String(rows.length)])}</span>
        <button type="button" className="action-button" onClick={() => copy('\t', plainCell)}>
          <Icon name="copy" />
          {t('GridCopyTsv')}
        </button>
        <button type="button" className="action-button" onClick={() => copy(',', csvCell)}>
          <Icon name="copy" />
          {t('GridCopyCsv')}
        </button>
      </div>
      <div className="results-grid-scroll">
        <table className="data results-grid-table">
          <thead>
            <tr>
              <th scope="col" aria-label="#" />
              {names.map((name, index) => (
                <th key={index} scope="col">{name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                <th scope="row">{rowIndex + 1}</th>
                {names.map((_, columnIndex) => {
                  const value = row[columnIndex] ?? null;
                  return (
                    <td key={columnIndex} className={typeof value === 'number' ? 'num' : undefined}>
                      {value === null
                        ? <span className="result-null">{t('GridNull')}</span>
                        : plainCell(value)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

