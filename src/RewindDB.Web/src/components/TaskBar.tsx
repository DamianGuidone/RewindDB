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

export interface TaskBarProps {
  items: TaskBarItem[];
}

/**
 * UC-39a: barra de tareas superior. Cada acceso a un panel lo muestra u
 * oculta (toggle) sin perder su estado: al reaparecer vuelve como estaba.
 */
export function TaskBar({ items }: TaskBarProps) {
  const { t } = useI18n();
  return (
    <nav className="task-bar" aria-label={t('TaskBarLabel')}>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={item.active ? 'task-bar-item active' : 'task-bar-item'}
          aria-label={item.panelId ? t('TaskBarToggle', [t(item.labelKey)]) : undefined}
          aria-pressed={item.panelId ? !!item.active : undefined}
          aria-current={item.panelId && item.active ? 'true' : undefined}
          title={t(item.labelKey)}
          onClick={item.onActivate}
        >
          <Icon name={item.icon} />
          <span>{t(item.labelKey)}</span>
        </button>
      ))}
    </nav>
  );
}
