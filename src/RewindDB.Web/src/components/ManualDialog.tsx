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
  /** UC-32: pasos numerados accionables (recorrido de aprendizaje). */
  steps?: string[];
  /** UC-32: consejo destacado de la sección. */
  tip?: string;
  /** UC-32: captura real del sistema (public/manual/...). */
  image?: string;
  caption?: string;
}

/** Manual integrado guiado (UC-32): recorrido de aprendizaje con pasos, consejos y capturas. */
export function ManualDialog({ open, onClose, initialSectionId }: ManualDialogProps) {
  const { t } = useI18n();
  const sections: ManualSection[] = [
    {
      id: 'first', icon: 'trial', title: t('ManualFirstTitle'), body: t('ManualFirstText'),
      steps: [t('ManualFirstSteps1'), t('ManualFirstSteps2'), t('ManualFirstSteps3'), t('ManualFirstSteps4')],
      tip: t('ManualFirstTip'),
      image: '/manual/manual-first.png', caption: t('ManualFirstCaption'),
    },
    {
      id: 'files', icon: 'files', title: t('ManualFilesTitle'), body: t('ManualFilesText'),
      steps: [t('ManualFilesSteps1'), t('ManualFilesSteps2'), t('ManualFilesSteps3')],
      tip: t('ManualFilesTip'),
      image: '/manual/manual-files.png', caption: t('ManualFilesCaption'),
    },
    {
      id: 'flow', icon: 'plan', title: t('ManualFlowTitle'), body: t('ManualFlowText'),
      steps: [t('ManualFlowSteps1'), t('ManualFlowSteps2'), t('ManualFlowSteps3'), t('ManualFlowSteps4')],
      tip: t('ManualFlowTip'),
      image: '/manual/manual-flow.png', caption: t('ManualFlowCaption'),
    },
    {
      id: 'undo', icon: 'history', title: t('ManualUndoTitle'), body: t('ManualUndoText'),
      steps: [t('ManualUndoSteps1'), t('ManualUndoSteps2'), t('ManualUndoSteps3')],
      tip: t('ManualUndoTip'),
      image: '/manual/manual-undo.png', caption: t('ManualUndoCaption'),
    },
    {
      id: 'security', icon: 'shield', title: t('ManualSecurityTitle'), body: t('ManualSecurityText'),
      steps: [t('ManualSecuritySteps1'), t('ManualSecuritySteps2'), t('ManualSecuritySteps3')],
      tip: t('ManualSecurityTip'),
    },
    {
      id: 'gui', icon: 'files', title: t('ManualGuiTitle'), body: t('ManualGuiText'),
      steps: [t('ManualGuiSteps1'), t('ManualGuiSteps2'), t('ManualGuiSteps3')],
      tip: t('ManualGuiTip'),
      image: '/manual/manual-gui.png', caption: t('ManualGuiCaption'),
    },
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
          {current.steps && (
            <ol className="manual-steps">
              {current.steps.map((step, index) => (
                <li key={index}>{step}</li>
              ))}
            </ol>
          )}
          {current.tip && (
            <aside className="manual-tip">
              <Icon name="manual" />
              <p><strong>{t('ManualTip')}:</strong> {current.tip}</p>
            </aside>
          )}
          {current.image && current.caption && (
            <figure className="manual-figure">
              <a href={current.image} target="_blank" rel="noreferrer">
                <img src={current.image} alt={current.caption} loading="lazy" />
              </a>
              <figcaption>{current.caption}</figcaption>
            </figure>
          )}
        </section>

        <nav className="manual-nav" aria-label={t('ManualOpen')}>
          <button
            type="button"
            className="action-button"
            disabled={active === 0}
            onClick={() => setActive((value) => Math.max(0, value - 1))}
          >
            {t('ManualPrev')}
          </button>
          <span role="status" className="note">
            {t('ManualProgress', [String(active + 1), String(sections.length)])}
          </span>
          <button
            type="button"
            className="action-button"
            disabled={active === sections.length - 1}
            onClick={() => setActive((value) => Math.min(sections.length - 1, value + 1))}
          >
            {t('ManualNext')}
          </button>
        </nav>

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
