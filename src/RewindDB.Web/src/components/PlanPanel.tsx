import { api, type Plan, type Script } from '../api/client';
import { useAsync } from '../hooks/useAsync';

export interface PlanPanelProps {
  scriptsFolder: string;
  rollbackFolder: string;
  plan: Plan | null;
  selectedPath: string | null;
  onFolders: (scripts: string, rollback: string) => void;
  onPlan: (plan: Plan) => void;
  onSelect: (script: Script) => void;
}

/** Calcula el orden de ejecución y permite elegir el script a editar. */
export function PlanPanel({
  scriptsFolder,
  rollbackFolder,
  plan,
  selectedPath,
  onFolders,
  onPlan,
  onSelect,
}: PlanPanelProps) {
  const build = useAsync(async () =>
    api.plans({ scriptsFolder, rollbackFolder, dryRun: true }));

  async function onSubmit() {
    if (!scriptsFolder.trim()) return;
    try {
      const result = await build.run();
      build.setData(result);
      onPlan(result);
    } catch {
      // useAsync ya expone el mensaje en build.error
    }
  }

  return (
    <section className="card" aria-labelledby="plan-title">
      <h2 id="plan-title">Plan de ejecución</h2>
      <div className="grid">
        <label>
          Carpeta de scripts
          <input
            aria-label="Carpeta de scripts"
            value={scriptsFolder}
            onChange={(event) => onFolders(event.target.value, rollbackFolder)}
          />
        </label>
        <label>
          Carpeta de rollbacks (opcional)
          <input
            aria-label="Carpeta de rollbacks"
            value={rollbackFolder}
            onChange={(event) => onFolders(scriptsFolder, event.target.value)}
          />
        </label>
      </div>
      <div className="toolbar">
        <button type="button" onClick={onSubmit} disabled={!scriptsFolder.trim() || build.loading}>
          {build.loading ? 'Calculando…' : 'Calcular plan'}
        </button>
        {plan && <span role="status">{String(plan.count)} scripts en orden</span>}
      </div>
      {build.error && <p role="alert" className="error-text">{build.error}</p>}

      {plan && (
        <table className="data">
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Script</th>
              <th scope="col">Rollback</th>
              <th scope="col">Origen</th>
              <th scope="col">Seleccionado</th>
            </tr>
          </thead>
          <tbody>
            {plan.scripts.map((script) => (
              <tr key={script.path}>
                <td>{String(script.order)}</td>
                <td>
                  <button
                    type="button"
                    className="link"
                    aria-current={script.path === selectedPath ? 'true' : undefined}
                    onClick={() => onSelect(script)}
                  >
                    {script.path}
                  </button>
                </td>
                <td>{script.rollbackPath ?? '—'}</td>
                <td>{script.origin ?? '—'}</td>
                <td>{script.selected ? 'sí' : 'no'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
