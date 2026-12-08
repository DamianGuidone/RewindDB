import { useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { api, type Plan, type Script } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { FolderTree } from './FolderTree';
import { HelpButton } from './HelpButton';
import { Icon } from './Icons';

export interface PlanPanelProps {
  scriptsFolder: string;
  rollbackFolder: string;
  plan: Plan | null;
  selectedPath: string | null;
  selectedPaths: string[] | null;
  onFolders: (scripts: string, rollback: string) => void;
  onPlan: (plan: Plan) => void;
  onSelect: (script: Script) => void;
  onToggle: (path: string) => void;
  onSelectPaths: (paths: string[]) => void;
  onOpenHelp?: (sectionId: string) => void;
  /** UC-30: generar el rollback faltante de un script (desde la BD). */
  onGenerateRollback?: (script: Script) => void;
  /** UC-30: generar los rollbacks faltantes de los seleccionados. */
  onGenerateMissing?: () => void;
  /** UC-30: guardar los rollbacks generados (borradores) en disco. */
  onSaveGenerated?: () => void;
  /** Scripts que ya tienen un borrador de rollback generado sin guardar. */
  generatedPaths?: string[];
  rollbackBusy?: boolean;
}

/** Calcula el orden de ejecución y permite elegir el script a editar. */
export function PlanPanel({
  scriptsFolder,
  rollbackFolder,
  plan,
  selectedPath,
  selectedPaths,
  onFolders,
  onPlan,
  onSelect,
  onToggle,
  onSelectPaths,
  onOpenHelp,
  onGenerateRollback,
  onGenerateMissing,
  onSaveGenerated,
  generatedPaths = [],
  rollbackBusy = false,
}: PlanPanelProps) {
  const { t } = useI18n();
  const [exploringFor, setExploringFor] = useState<'scripts' | 'rollback' | null>(null);
  const build = useAsync(async () =>
    api.plans({
      scriptsFolder,
      rollbackFolder,
      dryRun: true,
      selectedPaths: selectedPaths ?? undefined,
    }));

  // Selección vigente: el override del workspace manda; si no hay, la del último plan calculado.
  const effectiveSelected: string[] = selectedPaths ??
    (plan?.scripts.filter((script) => script.selected).map((script) => script.path) ?? []);

  const missingSelected = plan
    ? plan.scripts.filter((script) => effectiveSelected.includes(script.path) && !script.rollbackPath)
    : [];
  const generatedSelected = plan
    ? plan.scripts.filter((script) => !script.rollbackPath && generatedPaths.includes(script.path))
    : [];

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
      <div className="panel-title-row">
        <h2 id="plan-title">{t('WebStepPlan')}</h2>
        <HelpButton sectionId="flow" onOpenHelp={onOpenHelp} />
      </div>
      <div className="grid">
        <label>
          {t('WebScriptsFolder')}
          <input
            aria-label={t('WebScriptsFolder')}
            value={scriptsFolder}
            onChange={(event) => onFolders(event.target.value, rollbackFolder)}
          />
          <button
            type="button"
            className="action-button"
            aria-expanded={exploringFor === 'scripts'}
            aria-label={`${t('WbExploreFolder')}: ${t('WebScriptsFolder')}`}
            onClick={() => setExploringFor((current) => (current === 'scripts' ? null : 'scripts'))}
          >
            <Icon name="files" />
            {t('WbExploreFolder')}
          </button>
        </label>
        <label>
          {t('WebRollbackFolder')}
          <input
            aria-label={t('WebRollbackFolder')}
            value={rollbackFolder}
            onChange={(event) => onFolders(scriptsFolder, event.target.value)}
          />
          <button
            type="button"
            className="action-button"
            aria-expanded={exploringFor === 'rollback'}
            aria-label={`${t('WbExploreFolder')}: ${t('WebRollbackFolder')}`}
            onClick={() => setExploringFor((current) => (current === 'rollback' ? null : 'rollback'))}
          >
            <Icon name="files" />
            {t('WbExploreFolder')}
          </button>
        </label>
      </div>
      {exploringFor && (
        <FolderTree
          selectedFolder={exploringFor === 'scripts' ? scriptsFolder : rollbackFolder}
          onSelectFolder={(path) => {
            if (exploringFor === 'scripts') onFolders(path, rollbackFolder);
            else onFolders(scriptsFolder, path);
            setExploringFor(null);
          }}
        />
      )}
      <div className="toolbar">
        <button type="button" onClick={onSubmit} disabled={!scriptsFolder.trim()}>
          {build.loading ? t('WebCalculating') : t('WebCalculatePlan')}
        </button>
        {plan && <span role="status">{t('WebPlansCount', [String(plan.count)])}</span>}
      </div>
      {plan && (
        <>
          <div className="toolbar">
            <button
              type="button"
              className="action-button"
              onClick={() => onSelectPaths(plan.scripts.map((script) => script.path))}
            >
              <Icon name="check" />
              {t('WbSelectAll')}
            </button>
            <button
              type="button"
              className="action-button"
              onClick={() => onSelectPaths([])}
            >
              <Icon name="close" />
              {t('WbSelectNone')}
            </button>
            <button
              type="button"
              className="action-button"
              onClick={() => onSelectPaths(
                plan.scripts.filter((script) => !effectiveSelected.includes(script.path)).map((script) => script.path),
              )}
            >
              <Icon name="refresh" />
              {t('WbInvertSelection')}
            </button>
            <button
              type="button"
              className="action-button"
              disabled={build.loading}
              onClick={() => void onSubmit()}
            >
              <Icon name="refresh" />
              {t('WbRefresh')}
            </button>
          </div>
          <p role="status" className="note">
            {t('WbPlanStats', [
              String(plan.scripts.length),
              String(effectiveSelected.length),
              String(plan.scripts.filter((script) => script.rollbackPath).length),
              String(plan.scripts.filter((script) => !script.rollbackPath).length),
            ])}
          </p>
          {(onGenerateMissing && missingSelected.length > 0) || (onSaveGenerated && generatedSelected.length > 0) ? (
            <div className="toolbar">
              {onGenerateMissing && missingSelected.length > 0 && (
                <button
                  type="button"
                  className="action-button"
                  disabled={rollbackBusy}
                  onClick={onGenerateMissing}
                >
                  <Icon name="undo" />
                  {rollbackBusy ? t('PlanGenerating') : t('PlanGenerateMissing', [String(missingSelected.length)])}
                </button>
              )}
              {onSaveGenerated && generatedSelected.length > 0 && (
                <button
                  type="button"
                  className="action-button primary"
                  disabled={rollbackBusy}
                  onClick={onSaveGenerated}
                >
                  <Icon name="save" />
                  {t('PlanSaveGenerated', [String(generatedSelected.length)])}
                </button>
              )}
            </div>
          ) : null}
        </>
      )}
      {build.error && <p role="alert" className="error-text">{build.error}</p>}

      {plan && (
        <table className="data">
          <thead>
            <tr>
              <th scope="col">{t('WbInclude')}</th>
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
                <td>
                  <input
                    type="checkbox"
                    aria-label={`${t('WbInclude')} ${script.path}`}
                    checked={effectiveSelected.includes(script.path)}
                    onChange={() => onToggle(script.path)}
                  />
                </td>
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
                <td>
                  {script.rollbackPath ? (
                    script.rollbackPath
                  ) : generatedPaths.includes(script.path) ? (
                    <button
                      type="button"
                      className="link badge-draft"
                      aria-label={`${t('PlanDraftReady')}: ${script.path}`}
                      onClick={() => onSelect(script)}
                    >
                      {t('PlanDraftReady')}
                    </button>
                  ) : onGenerateRollback ? (
                    <>
                      <span className="badge-missing">{t('WbNoRollback')}</span>{' '}
                      <button
                        type="button"
                        className="link"
                        disabled={rollbackBusy}
                        aria-label={`${t('PlanGenerateRollback')}: ${script.path}`}
                        onClick={() => onGenerateRollback(script)}
                      >
                        {t('PlanGenerateRollback')}
                      </button>
                    </>
                  ) : (
                    t('WebNone')
                  )}
                </td>
                <td>{script.origin ?? t('WebNone')}</td>
                <td>{effectiveSelected.includes(script.path) ? t('WebYes') : t('WebNo')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
