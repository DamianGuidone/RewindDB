import { useEffect, useRef } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { api, type ConnectionInput, type ImpactReport } from '../api/client';
import { useAsync } from '../hooks/useAsync';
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
}

/** Impacto estimado: sólo lectura, nunca escribe en la base de datos. */
export function PreviewPanel({ context, disabled, runSignal }: PreviewPanelProps) {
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

  const lastSignal = useRef(runSignal ?? 0);
  useEffect(() => {
    if (!runSignal || runSignal === lastSignal.current || disabled) return;
    lastSignal.current = runSignal;
    void onPreview();
    // Sólo la señal dispara el análisis; el contexto se lee al ejecutar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runSignal, disabled]);

  const report: ImpactReport | null = preview.data;

  return (
    <section className="card" aria-labelledby="preview-title">
      <h2 id="preview-title">{t('WebPreviewTitle')}</h2>
      <button type="button" className="action-button" onClick={onPreview} disabled={disabled || preview.loading}>
        <Icon name="search" />
        {preview.loading ? t('WebAnalyzing') : t('WebAnalyzeImpact')}
      </button>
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
    </section>
  );
}
