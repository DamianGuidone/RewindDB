import { useI18n } from '../i18n/I18nProvider';
import { Icon } from './Icons';

export interface HelpButtonProps {
  /** Sección del manual integrado a abrir (UC-28). */
  sectionId: string;
  onOpenHelp?: (sectionId: string) => void;
}

/** Botón de ayuda contextual: abre el manual integrado en la sección del panel. */
export function HelpButton({ sectionId, onOpenHelp }: HelpButtonProps) {
  const { t } = useI18n();
  if (!onOpenHelp) return null;
  return (
    <button
      type="button"
      className="icon-button help-button"
      aria-label={t('ManualOpen')}
      title={t('ManualOpen')}
      onClick={() => onOpenHelp(sectionId)}
    >
      <Icon name="manual" />
    </button>
  );
}
