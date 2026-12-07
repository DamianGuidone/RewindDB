import { useEffect } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { Icon } from './Icons';

export interface ManualDialogProps {
  open: boolean;
  onClose: () => void;
}

/** Manual integrado: seguridad, flujo, reversibilidad y atajos en un solo lugar. */
export function ManualDialog({ open, onClose }: ManualDialogProps) {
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

  const sections = [
    { icon: 'shield' as const, title: t('ManualSecurityTitle'), body: t('ManualSecurityText') },
    { icon: 'plan' as const, title: t('ManualFlowTitle'), body: t('ManualFlowText') },
    { icon: 'history' as const, title: t('ManualUndoTitle'), body: t('ManualUndoText') },
  ];

  return (
    <div className="palette-backdrop" onMouseDown={onClose}>
      <div
        className="manual-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={t('ManualTitle')}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="manual-header">
          <span className="manual-mark"><Icon name="shield" /></span>
          <div>
            <h2>{t('ManualTitle')}</h2>
            <p className="note">{t('ManualIntro')}</p>
          </div>
          <button type="button" aria-label={t('WebCancel')} onClick={onClose}>×</button>
        </header>

        <div className="manual-grid">
          {sections.map((section) => (
            <section key={section.title} className="manual-card">
              <h3><Icon name={section.icon} /> {section.title}</h3>
              <p>{section.body}</p>
            </section>
          ))}
        </div>

        <section className="manual-card">
          <h3><Icon name="manual" /> {t('ManualShortcutsTitle')}</h3>
          <dl className="shortcuts">
            <div><dt>Ctrl + S</dt><dd>{t('WbSave')}</dd></div>
            <div><dt>Ctrl + Shift + P</dt><dd>{t('WbCommands')}</dd></div>
            <div><dt>Alt + 1…8</dt><dd>{t('WbShortcuts')}</dd></div>
            <div><dt>Esc</dt><dd>{t('WebCancel')}</dd></div>
          </dl>
        </section>
      </div>
    </div>
  );
}
