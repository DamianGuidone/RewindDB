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
  /** UC-35: orden manual persistido (drag & drop); manda sobre el del servidor. */
  orderPaths?: string[];
  /** UC-35: avisa el nuevo orden completo del listado al soltar o mover. */
  onReorder?: (paths: string[]) => void;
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
  orderPaths = [],
  onReorder,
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

  // UC-35: orden visible = manual persistido primero; el resto conserva el del servidor.
  const displayedScripts = (() => {
    if (!plan || orderPaths.length === 0) return plan?.scripts ?? [];
    const positions = new Map(orderPaths.map((path, index) => [path, index]));
    return plan.scripts
      .map((script, index) => ({ script, index }))
      .sort((a, b) =>
        (positions.get(a.script.path) ?? Number.MAX_SAFE_INTEGER) -
        (positions.get(b.script.path) ?? Number.MAX_SAFE_INTEGER) || a.index - b.index)
      .map((entry) => entry.script);
  })();

  const [dragPath, setDragPath] = useState<string | null>(null);
  const [dragOverPath, setDragOverPath] = useState<string | null>(null);

  function folderLabel(path: string): string {
    const base = scriptsFolder;
    const relative = base && path.toLowerCase().startsWith(base.toLowerCase())
      ? path.slice(base.length)
      : path;
    const parts = relative.split(/[\\/]+/).filter(Boolean);
    const dirs = parts.slice(0, -1);
    return dirs.length > 0 ? dirs.join('/') : t('PlanRootFolder');
  }

  function moveBy(path: string, delta: number) {
    if (!onReorder) return;
    const paths = displayedScripts.map((script) => script.path);
    const from = paths.indexOf(path);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= paths.length) return;
    [paths[from], paths[to]] = [paths[to], paths[from]];
    onReorder(paths);
  }

  function dropOn(targetPath: string) {
    if (!onReorder || !dragPath || dragPath === targetPath) return;
    const paths = displayedScripts.map((script) => script.path);
    const from = paths.indexOf(dragPath);
    const to = paths.indexOf(targetPath);
    setDragPath(null);
    setDragOverPath(null);
    if (from < 0 || to < 0) return;
    const [moved] = paths.splice(from, 1);
    paths.splice(to, 0, moved);
    onReorder(paths);
  }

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
              <th scope="col">{t('PlanOrder')}</th>
              <th scope="col">{t('WbInclude')}</th>
              <th scope="col">{t('WebNumber')}</th>
              <th scope="col">{t('WebScript')}</th>
              <th scope="col">{t('WebRollback')}</th>
              <th scope="col">{t('WebOrigin')}</th>
              <th scope="col">{t('WebSelected')}</th>
            </tr>
          </thead>
          <tbody>
            {displayedScripts.flatMap((script, index) => {
              const label = folderLabel(script.path);
              const showGroup = index === 0 || label !== folderLabel(displayedScripts[index - 1].path);
              const groupCount = displayedScripts.filter((s) => folderLabel(s.path) === label).length;
              const rows = [];
              if (showGroup) {
                rows.push(
                  <tr key={`group-${script.path}`} className="group-row">
                    <td colSpan={7}>{label} ({groupCount})</td>
                  </tr>,
                );
              }
              rows.push(
              <tr
                key={script.path}
                draggable={!!onReorder}
                className={dragOverPath === script.path ? 'drag-over' : undefined}
                onDragStart={(event) => { setDragPath(script.path); event.dataTransfer?.setData('text/plain', script.path); }}
                onDragOver={(event) => { event.preventDefault(); setDragOverPath(script.path); }}
                onDragLeave={() => setDragOverPath(null)}
                onDrop={(event) => { event.preventDefault(); dropOn(script.path); }}
              >
                <td className="order-cell">
                  <span className="drag-handle" aria-hidden="true">⠿</span>{' '}
                  <button
                    type="button"
                    className="link"
                    aria-label={`${t('PlanMoveUp')}: ${script.path}`}
                    disabled={!onReorder || index === 0}
                    onClick={() => moveBy(script.path, -1)}
                  >
                    ↑
                  </button>{' '}
                  <button
                    type="button"
                    className="link"
                    aria-label={`${t('PlanMoveDown')}: ${script.path}`}
                    disabled={!onReorder || index === displayedScripts.length - 1}
                    onClick={() => moveBy(script.path, 1)}
                  >
                    ↓
                  </button>
                </td>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`${t('WbInclude')} ${script.path}`}
                    checked={effectiveSelected.includes(script.path)}
                    onChange={() => onToggle(script.path)}
                  />
                </td>
                <td>{String(index + 1)}</td>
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
              </tr>,
              );
              return rows;
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
