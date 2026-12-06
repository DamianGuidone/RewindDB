import { useI18n } from '../i18n/I18nProvider';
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
  const { t } = useI18n();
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
      <h2 id="plan-title">{t('WebStepPlan')}</h2>
      <div className="grid">
        <label>
          {t('WebScriptsFolder')}
          <input
            aria-label={t('WebScriptsFolder')}
            value={scriptsFolder}
            onChange={(event) => onFolders(event.target.value, rollbackFolder)}
          />
        </label>
        <label>
          {t('WebRollbackFolder')}
          <input
            aria-label={t('WebRollbackFolder')}
            value={rollbackFolder}
            onChange={(event) => onFolders(scriptsFolder, event.target.value)}
          />
        </label>
      </div>
      <div className="toolbar">
        <button type="button" onClick={onSubmit} disabled={!scriptsFolder.trim() || build.loading}>
          {build.loading ? t('WebCalculating') : t('WebCalculatePlan')}
        </button>
        {plan && <span role="status">{t('WebPlansCount', [String(plan.count)])}</span>}
      </div>
      {build.error && <p role="alert" className="error-text">{build.error}</p>}

      {plan && (
        <table className="data">
          <thead>
            <tr>
              <th scope="col">{t('WebNumber')}</th>
              <th scope="col">{t('WebScript')}</th>
              <th scope="col">{t('WebRollback')}</th>
              <th scope="col">{t('WebOrigin')}</th>
              <th scope="col">{t('WebSelected')}</th>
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
                <td>{script.rollbackPath ?? t('WebNone')}</td>
                <td>{script.origin ?? t('WebNone')}</td>
                <td>{script.selected ? t('WebYes') : t('WebNo')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
