import { useEffect, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { Icon, type IconName } from './Icons';

export interface ManualDialogProps {
  open: boolean;
  onClose: () => void;
  /** Sección inicial al montar (p. ej. 'tokens' desde Orígenes remotos). */
  initialSectionId?: string;
}

interface ManualSection {
  id: string;
  icon: IconName;
  title: string;
  body: string;
}

/** Manual integrado por pestañas: seguro, flujo, GUI, tokens, CLI, API, configuración y fallos. */
export function ManualDialog({ open, onClose, initialSectionId }: ManualDialogProps) {
  const { t } = useI18n();
  const sections: ManualSection[] = [
    { id: 'first', icon: 'trial', title: t('ManualFirstTitle'), body: t('ManualFirstText') },
    { id: 'security', icon: 'shield', title: t('ManualSecurityTitle'), body: t('ManualSecurityText') },
    { id: 'undo', icon: 'history', title: t('ManualUndoTitle'), body: t('ManualUndoText') },
    { id: 'flow', icon: 'plan', title: t('ManualFlowTitle'), body: t('ManualFlowText') },
    { id: 'gui', icon: 'files', title: t('ManualGuiTitle'), body: t('ManualGuiText') },
    { id: 'files', icon: 'plan', title: t('ManualFilesTitle'), body: t('ManualFilesText') },
    { id: 'engines', icon: 'connection', title: t('ManualEnginesTitle'), body: t('ManualEnginesText') },
    { id: 'tokens', icon: 'sources', title: t('ManualTokensTitle'), body: t('ManualTokensText') },
    { id: 'snippets', icon: 'snippets', title: t('ManualSnippetsTitle'), body: t('ManualSnippetsText') },
    { id: 'cli', icon: 'commands', title: t('ManualCliTitle'), body: t('ManualCliText') },
    { id: 'api', icon: 'connection', title: t('ManualApiTitle'), body: t('ManualApiText') },
    { id: 'config', icon: 'sources', title: t('ManualConfigTitle'), body: t('ManualConfigText') },
    { id: 'trouble', icon: 'manual', title: t('ManualTroubleTitle'), body: t('ManualTroubleText') },
  ];
  const [active, setActive] = useState(() => {
    const index = sections.findIndex((section) => section.id === initialSectionId);
    return index >= 0 ? index : 0;
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const current = sections[active] ?? sections[0];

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
          <button type="button" autoFocus aria-label={t('WebCancel')} onClick={onClose}>×</button>
        </header>

        <div className="manual-tabs" role="tablist" aria-label={t('ManualOpen')}>
          {sections.map((section, index) => (
            <button
              key={section.id}
              type="button"
              role="tab"
              aria-selected={active === index}
              onClick={() => setActive(index)}
            >
              <Icon name={section.icon} />
              {section.title}
            </button>
          ))}
        </div>

        <section className="manual-card" role="tabpanel" aria-label={current.title}>
          <h3><Icon name={current.icon} /> {current.title}</h3>
          {current.body.split('\n').filter(Boolean).map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </section>

        <section className="manual-card manual-shortcuts">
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
