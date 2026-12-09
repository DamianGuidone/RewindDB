import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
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
  /** UC-37: false cuando el shell ya pone el encabezado (panel de trabajo). */
  showHeading?: boolean;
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
  showHeading = true,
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

  // UC-37: arrastre por puntero desde el handle. El draggable HTML5 sobre
  // <tr> no iniciaba el drag en el navegador (checkbox/links lo cancelaban).
  const [draggingPath, setDraggingPath] = useState<string | null>(null);
  const [insertIndex, setInsertIndex] = useState<number | null>(null);
  const rowRefs = useRef(new Map<string, HTMLTableRowElement>());
  const dragRef = useRef<{ path: string; from: number; insert: number } | null>(null);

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

  function computeInsertIndex(clientY: number): number {
    for (let i = 0; i < displayedScripts.length; i++) {
      const el = rowRefs.current.get(displayedScripts[i].path);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (clientY < rect.top + rect.height / 2) return i;
    }
    return displayedScripts.length;
  }

  function startPointerDrag(event: ReactPointerEvent, path: string) {
    if (!onReorder) return;
    event.preventDefault();
    event.stopPropagation();
    const from = displayedScripts.findIndex((script) => script.path === path);
    if (from < 0) return;
    dragRef.current = { path, from, insert: from };
    setDraggingPath(path);
    setInsertIndex(from);
  }

  useEffect(() => {
    if (!draggingPath) return;

    function onMove(event: PointerEvent) {
      if (!dragRef.current) return;
      const index = computeInsertIndex(event.clientY);
      dragRef.current.insert = index;
      setInsertIndex(index);
    }

    function finish(commit: boolean) {
      const drag = dragRef.current;
      dragRef.current = null;
      setDraggingPath(null);
      setInsertIndex(null);
      if (!commit || !drag || !onReorder) return;
      if (drag.insert === drag.from || drag.insert === drag.from + 1) return;
      const paths = displayedScripts.map((script) => script.path);
      const [moved] = paths.splice(drag.from, 1);
      paths.splice(drag.insert > drag.from ? drag.insert - 1 : drag.insert, 0, moved);
      onReorder(paths);
    }

    const onUp = () => finish(true);
    const onCancel = () => finish(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
    // displayedScripts/onReorder se releen al soltar; el arrastre no los cambia.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draggingPath]);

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
    <section
      className="card plan-panel"
      aria-labelledby={showHeading ? 'plan-title' : undefined}
      aria-label={showHeading ? undefined : t('WbPlanTitle')}
    >
      {showHeading && (
        <div className="panel-title-row">
          <h2 id="plan-title">{t('WebStepPlan')}</h2>
          <HelpButton sectionId="flow" onOpenHelp={onOpenHelp} />
        </div>
      )}
      {/* UC-48: el panel se explica en una línea antes de pedir carpetas. */}
      <p className="note work-intro">{t('WbWorkIntro')}</p>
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
      </div>
      {/* UC-48: los rollbacks en disco son opcionales (si faltan, se pueden
          generar); la carpeta vive colapsada para no competir con la lista. */}
      <details className="work-rollback-folder">
        <summary>{t('WebRollbackFolder')}</summary>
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
      </details>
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
              onClick={() => onSelectPaths(displayedScripts.map((script) => script.path))}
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
                displayedScripts.filter((script) => !effectiveSelected.includes(script.path)).map((script) => script.path),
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
      {/* UC-48: sin archivos todavía, una guía explícita en vez de un hueco. */}
      {!plan && !build.error && (
        <p className="note work-empty">{t('WbWorkEmpty')}</p>
      )}

      {plan && (
        <div className="plan-table-wrap">
        <table className="data plan-table">
          <thead>
            <tr>
              <th scope="col">{t('PlanOrder')}</th>
              <th scope="col">{t('WbInclude')}</th>
              <th scope="col">{t('WebNumber')}</th>
              <th scope="col">{t('WebScript')}</th>
              <th scope="col">{t('WebRollback')}</th>
            </tr>
          </thead>
          <tbody>
            {displayedScripts.flatMap((script, index) => {
              const label = folderLabel(script.path);
              const showGroup = index === 0 || label !== folderLabel(displayedScripts[index - 1].path);
              const groupCount = displayedScripts.filter((s) => folderLabel(s.path) === label).length;
              const selected = effectiveSelected.includes(script.path);
              const rows = [];
              if (insertIndex === index) {
                rows.push(
                  <tr key={`drop-${index}`} className="drop-line" aria-hidden="true">
                    <td colSpan={5} />
                  </tr>,
                );
              }
              if (showGroup) {
                rows.push(
                  <tr key={`group-${script.path}`} className="group-row">
                    <td colSpan={5}>{label} ({groupCount})</td>
                  </tr>,
                );
              }
              rows.push(
              <tr
                key={script.path}
                ref={(el) => {
                  if (el) rowRefs.current.set(script.path, el);
                  else rowRefs.current.delete(script.path);
                }}
                className={[
                  selected ? 'row-selected' : 'row-unselected',
                  script.path === selectedPath ? 'row-open' : undefined,
                  script.path === draggingPath ? 'row-dragging' : undefined,
                ].filter(Boolean).join(' ')}
              >
                <td className="order-cell">
                  <button
                    type="button"
                    className="drag-handle"
                    aria-label={t('PlanDragHandle', [script.path])}
                    title={t('PlanDragHandle', [script.path])}
                    disabled={!onReorder}
                    onPointerDown={(event) => startPointerDrag(event, script.path)}
                    onClick={(event) => event.preventDefault()}
                  >
                    ⠿
                  </button>{' '}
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
                <td className="plan-num">
                  <span className={selected ? 'order-badge order-badge-selected' : 'order-badge'}>
                    {index + 1}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    className="link script-link"
                    title={script.path}
                    aria-current={script.path === selectedPath ? 'true' : undefined}
                    onClick={() => onSelect(script)}
                  >
                    {script.path.split(/[\\/]+/).filter(Boolean).pop() ?? script.path}
                  </button>
                </td>
                <td>
                  {script.rollbackPath ? (
                    <span className="rollback-cell">
                      <span className="rollback-ok" title={script.rollbackPath}>
                        <span aria-hidden="true">✓</span> {t('PlanWithRollback')}
                      </span>
                      <span className="rollback-path" title={script.rollbackPath}>{script.rollbackPath}</span>
                    </span>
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
              </tr>,
              );
              return rows;
            })}
            {insertIndex === displayedScripts.length && displayedScripts.length > 0 && (
              <tr className="drop-line" aria-hidden="true">
                <td colSpan={5} />
              </tr>
            )}
          </tbody>
        </table>
        </div>
      )}
    </section>
  );
}
