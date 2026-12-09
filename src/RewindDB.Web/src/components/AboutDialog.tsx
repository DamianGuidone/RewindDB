import { useEffect } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { Icon } from './Icons';

export interface AboutDialogProps {
  open: boolean;
  onClose: () => void;
}

/**
 * UC-50: «Acerca de» visible desde la app — además del archivo LICENSE del
 * repo, quien distribuye una versión modificada ve acá el aviso de copyright
 * y la condición de la licencia MIT (incluir ambos avisos en las copias).
 */
export function AboutDialog({ open, onClose }: AboutDialogProps) {
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="palette-backdrop" onMouseDown={onClose}>
      <div
        className="manual-dialog about-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={t('AboutTitle')}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="manual-header">
          <span className="manual-mark"><Icon name="connection" /></span>
          <div>
            <h2>{t('AboutTitle')}</h2>
            <p className="note">{t('AboutPurpose')}</p>
          </div>
          <button type="button" autoFocus aria-label={t('WebCancel')} onClick={onClose}>×</button>
        </header>

        <p className="about-copyright">{t('AboutCopyright')}</p>
        <p className="note">{t('AboutLicense')}</p>

        <div className="toolbar about-actions">
          <button type="button" className="action-button primary" onClick={onClose}>
            {t('AboutClose')}
          </button>
        </div>
      </div>
    </div>
  );
}
