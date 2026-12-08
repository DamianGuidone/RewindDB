import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import type { PanelId } from '../state/appState';
import { Icon, type IconName } from './Icons';

export interface TaskBarItem {
  id: string;
  labelKey: string;
  icon: IconName;
  /** Panel que muestra/oculta; undefined = comando puntual (sin toggle). */
  panelId?: PanelId;
  /** true si el panel está visible ahora (marca el acceso activo). */
  active?: boolean;
  onActivate: () => void;
}

/** UC-39b: entrada del catálogo ofrecido para agregar a la barra. */
export interface TaskBarCatalogEntry {
  id: string;
  labelKey: string;
  icon: IconName;
}

export interface TaskBarProps {
  items: TaskBarItem[];
  catalog?: TaskBarCatalogEntry[];
  presets?: { id: string; labelKey: string; ids: string[] }[];
  onReorder?: (ids: string[]) => void;
  onAdd?: (id: string) => void;
  onReset?: () => void;
}

/**
 * UC-39a/b: barra de tareas superior. En modo normal cada acceso muestra u
 * oculta su panel sin perder su estado; en modo personalizar se puede
 * quitar, reordenar (↑/↓ o arrastrando) y agregar accesos, o aplicar un preset.
 */
export function TaskBar({ items, catalog = [], presets = [], onReorder, onAdd, onReset }: TaskBarProps) {
  const { t } = useI18n();
  const [customizing, setCustomizing] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [insertAt, setInsertAt] = useState<number | null>(null);
  const itemRefs = useRef(new Map<string, HTMLButtonElement>());
  const dragRef = useRef<{ id: string; from: number; insert: number } | null>(null);

  const missing = catalog.filter((entry) => !items.some((item) => item.id === entry.id));

  function moveBy(id: string, delta: number) {
    if (!onReorder) return;
    const ids = items.map((item) => item.id);
    const from = ids.indexOf(id);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    onReorder(ids);
  }

  function removeItem(id: string) {
    if (!onReorder) return;
    onReorder(items.map((item) => item.id).filter((entry) => entry !== id));
  }

  function insertIndexAt(clientX: number): number {
    for (let i = 0; i < items.length; i++) {
      const el = itemRefs.current.get(items[i].id);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (clientX < rect.left + rect.width / 2) return i;
    }
    return items.length;
  }

  function startDrag(event: React.PointerEvent, id: string) {
    if (!onReorder) return;
    event.preventDefault();
    event.stopPropagation();
    const from = items.findIndex((item) => item.id === id);
    if (from < 0) return;
    dragRef.current = { id, from, insert: from };
    setDragId(id);
    setInsertAt(from);
  }

  useEffect(() => {
    if (!dragId) return;

    function onMove(event: PointerEvent) {
      if (!dragRef.current) return;
      const index = insertIndexAt(event.clientX);
      dragRef.current.insert = index;
      setInsertAt(index);
    }

    function finish(commit: boolean) {
      const drag = dragRef.current;
      dragRef.current = null;
      setDragId(null);
      setInsertAt(null);
      if (!commit || !drag || !onReorder) return;
      if (drag.insert === drag.from || drag.insert === drag.from + 1) return;
      const ids = items.map((item) => item.id);
      const [moved] = ids.splice(drag.from, 1);
      ids.splice(drag.insert > drag.from ? drag.insert - 1 : drag.insert, 0, moved);
      onReorder(ids);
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
    // items/onReorder se releen al soltar; el arrastre no los cambia.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragId]);

  return (
    <nav className="task-bar" aria-label={t('TaskBarLabel')}>
      {items.map((item, index) => (
        <span key={item.id} className="task-bar-entry">
          {customizing && insertAt === index && dragId && (
            <span className="task-bar-drop" aria-hidden="true" />
          )}
          <button
            type="button"
            ref={(el) => {
              if (el) itemRefs.current.set(item.id, el);
              else itemRefs.current.delete(item.id);
            }}
            className={[
              item.active ? 'task-bar-item active' : 'task-bar-item',
              item.id === dragId ? 'task-bar-dragging' : undefined,
            ].filter(Boolean).join(' ')}
            aria-label={item.panelId ? t('TaskBarToggle', [t(item.labelKey)]) : undefined}
            aria-pressed={item.panelId ? !!item.active : undefined}
            aria-current={item.panelId && item.active ? 'true' : undefined}
            title={t(item.labelKey)}
            onClick={item.onActivate}
            onPointerDown={customizing ? (event) => startDrag(event, item.id) : undefined}
          >
            <Icon name={item.icon} />
            <span>{t(item.labelKey)}</span>
          </button>
          {customizing && (
            <>
              <button
                type="button"
                className="icon-button task-bar-mini"
                aria-label={t('TaskBarMoveUp', [t(item.labelKey)])}
                title={t('TaskBarMoveUp', [t(item.labelKey)])}
                disabled={!onReorder || index === 0}
                onClick={() => moveBy(item.id, -1)}
              >
                ‹
              </button>
              <button
                type="button"
                className="icon-button task-bar-mini"
                aria-label={t('TaskBarMoveDown', [t(item.labelKey)])}
                title={t('TaskBarMoveDown', [t(item.labelKey)])}
                disabled={!onReorder || index === items.length - 1}
                onClick={() => moveBy(item.id, 1)}
              >
                ›
              </button>
              <button
                type="button"
                className="icon-button task-bar-mini"
                aria-label={t('TaskBarRemove', [t(item.labelKey)])}
                title={t('TaskBarRemove', [t(item.labelKey)])}
                disabled={!onReorder}
                onClick={() => removeItem(item.id)}
              >
                ×
              </button>
            </>
          )}
        </span>
      ))}
      {customizing && insertAt === items.length && dragId && (
        <span className="task-bar-drop" aria-hidden="true" />
      )}
      <span className="task-bar-spacer" />
      {onReorder && (
        <button
          type="button"
          className="task-bar-item"
          aria-expanded={customizing}
          onClick={() => { setCustomizing((value) => !value); setAddOpen(false); }}
        >
          {customizing ? t('TaskBarDone') : t('TaskBarCustomize')}
        </button>
      )}
      {customizing && (
        <span className="task-bar-customize">
          {missing.length > 0 && onAdd && (
            <>
              <button
                type="button"
                className="task-bar-item"
                aria-expanded={addOpen}
                onClick={() => setAddOpen((value) => !value)}
              >
                {t('TaskBarAdd')}
              </button>
              {addOpen && (
                <span className="task-bar-add-menu" role="menu">
                  {missing.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      role="menuitem"
                      className="task-bar-item"
                      onClick={() => { onAdd(entry.id); setAddOpen(false); }}
                    >
                      <Icon name={entry.icon} /> {t(entry.labelKey)}
                    </button>
                  ))}
                </span>
              )}
            </>
          )}
          {presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="task-bar-item"
              onClick={() => onReorder?.(preset.ids)}
            >
              {t(preset.labelKey)}
            </button>
          ))}
          {onReset && (
            <button type="button" className="task-bar-item" onClick={onReset}>
              {t('TaskBarReset')}
            </button>
          )}
        </span>
      )}
    </nav>
  );
}
