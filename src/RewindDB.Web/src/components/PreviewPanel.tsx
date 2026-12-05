import { api, type ConnectionInput, type ImpactReport } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { ResultsPanel } from './ResultsPanel';

export interface ExecutionContext {
  connection: ConnectionInput;
  scriptsFolder: string;
  rollbackFolder: string;
}

export interface PreviewPanelProps {
  context: ExecutionContext;
  disabled?: boolean;
}

/** Impacto estimado: sólo lectura, nunca escribe en la base de datos. */
export function PreviewPanel({ context, disabled }: PreviewPanelProps) {
  const preview = useAsync(async () =>
    api.preview({
      connection: context.connection,
      scriptsFolder: context.scriptsFolder,
      rollbackFolder: context.rollbackFolder || null,
    }));

  async function onPreview() {
    try {
      await preview.run();
    } catch {
      // useAsync ya expone el mensaje en preview.error
    }
  }

  const report: ImpactReport | null = preview.data;

  return (
    <section className="card" aria-labelledby="preview-title">
      <h2 id="preview-title">Vista previa de impacto</h2>
      <button type="button" onClick={onPreview} disabled={disabled || preview.loading}>
        {preview.loading ? 'Analizando…' : 'Analizar impacto'}
      </button>
      {preview.error && <p role="alert" className="error-text">{preview.error}</p>}
      {report && (
        <ResultsPanel
          title="Resultado del análisis"
          status={`${String(report.count)} sentencias · ${String(report.warnings)} avisos`}
        />
      )}
      {report && report.items.length > 0 && (
        <table className="data">
          <thead>
            <tr>
              <th scope="col">Script</th>
              <th scope="col">Sentencia</th>
              <th scope="col">Categoría</th>
              <th scope="col">Reversible</th>
              <th scope="col">Avisos</th>
            </tr>
          </thead>
          <tbody>
            {report.items.map((item, index) => (
              <tr key={`${item.scriptName}-${index}`}>
                <td>{item.scriptName}</td>
                <td><code>{item.statement}</code></td>
                <td>{item.category}</td>
                <td>{item.reversible ? 'sí' : 'no'}</td>
                <td>{item.warnings.join('; ') || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
