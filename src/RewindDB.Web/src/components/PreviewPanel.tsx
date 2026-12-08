import { useEffect, useRef } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { api, type ConnectionInput, type ImpactReport } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { HelpButton } from './HelpButton';
import { Icon } from './Icons';
import { ResultsPanel } from './ResultsPanel';

export interface ExecutionContext {
  connection: ConnectionInput;
  scriptsFolder: string;
  rollbackFolder: string;
  selectedPaths: string[] | null;
}

export interface PreviewPanelProps {
  context: ExecutionContext;
  disabled?: boolean;
  /** Señal del editor: cada incremento ejecuta el análisis una vez. */
  runSignal?: number;
  onOpenHelp?: (sectionId: string) => void;
}

/** Impacto estimado: sólo lectura, nunca escribe en la base de datos. */
export function PreviewPanel({ context, disabled, runSignal, onOpenHelp }: PreviewPanelProps) {
  const { t } = useI18n();
  const preview = useAsync(async () =>
    api.preview({
      connection: context.connection,
      scriptsFolder: context.scriptsFolder,
      rollbackFolder: context.rollbackFolder || null,
      selectedPaths: context.selectedPaths ?? undefined,
    }));

  async function onPreview() {
    try {
      await preview.run();
    } catch {
      // useAsync ya expone el mensaje en preview.error
    }
  }

  // UC-40b: arranca en 0 para procesar la señal pendiente si el panel monta tarde.
  const lastSignal = useRef(0);
  useEffect(() => {
    if (!runSignal || runSignal === lastSignal.current || disabled) return;
    lastSignal.current = runSignal;
    void onPreview();
    // Sólo la señal dispara el análisis; el contexto se lee al ejecutar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runSignal, disabled]);

  const report: ImpactReport | null = preview.data;

  function exportCsv() {
    if (!report) return;
    const escape = (value: string | number | boolean) => `"${String(value).replaceAll('"', '""')}"`;
    const header = ['Script', 'Statement', t('WebCategory'), t('WebReversible'), t('WebWarnings')].map(escape).join(',');
    const rows = report.items.map((item) => [
      item.scriptName,
      item.statement,
      item.category,
      item.reversible ? t('WebYes') : t('WebNo'),
      item.warnings.join('; '),
    ].map(escape).join(','));
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `preview-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="card" aria-labelledby="preview-title">
      <div className="panel-title-row">
        <h2 id="preview-title">{t('WebPreviewTitle')}</h2>
        <HelpButton sectionId="flow" onOpenHelp={onOpenHelp} />
      </div>
      <button type="button" className="action-button" onClick={onPreview} disabled={disabled || preview.loading}>
        <Icon name="search" />
        {preview.loading ? t('WebAnalyzing') : t('WebAnalyzeImpact')}
      </button>
      {report && (
        <button type="button" className="action-button" onClick={exportCsv}>
          <Icon name="save" />
          {t('PreviewExport')}
        </button>
      )}
      {preview.error && <p role="alert" className="error-text">{preview.error}</p>}
      {report && (
        <ResultsPanel
          title={t('WebAnalysisResult')}
          status={t('WebImpactSummary', [String(report.count), String(report.warnings)])}
        />
      )}
      {report && report.items.length > 0 && (
        <table className="data">
          <thead>
            <tr>
              <th scope="col">{t('WebScript')}</th>
              <th scope="col">{t('WebStatement')}</th>
              <th scope="col">{t('WebCategory')}</th>
              <th scope="col">{t('WebReversible')}</th>
              <th scope="col">{t('WebWarnings')}</th>
            </tr>
          </thead>
          <tbody>
            {report.items.map((item, index) => (
              <tr key={`${item.scriptName}-${index}`}>
                <td>{item.scriptName}</td>
                <td><code>{item.statement}</code></td>
                <td>{item.category}</td>
                <td>{item.reversible ? t('WebYes') : t('WebNo')}</td>
                <td>{item.warnings.join('; ') || t('WebNone')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {report && Number(report.warnings) > 0 && <p className="note">{t('PreviewWarnHint')}</p>}
    </section>
  );
}
