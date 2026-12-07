import { useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { snippetsForEngine, type Snippet } from '../snippets/catalog';
import { Icon } from './Icons';

export interface SnippetsPanelProps {
  providerId: string;
  onInsert: (sql: string) => void;
  onSelectEngine: () => void;
}

/** Snippets del motor activo: insertar o copiar, nunca ejecutar solo. */
export function SnippetsPanel({ providerId, onInsert, onSelectEngine }: SnippetsPanelProps) {
  const { t } = useI18n();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const snippets = snippetsForEngine(providerId);

  async function copy(snippet: Snippet) {
    try {
      await navigator.clipboard.writeText(snippet.sql);
      setCopiedId(snippet.id);
    } catch {
      setCopiedId(null);
    }
  }

  if (!providerId || snippets.length === 0) {
    return (
      <div className="stack">
        <p role="status">{t('SnipNoEngine')}</p>
        <button type="button" className="action-button" onClick={onSelectEngine}>
          <Icon name="connection" />
          {t('WbConnectionTitle')}
        </button>
      </div>
    );
  }

  return (
    <div className="stack snippets-list">
      <p role="status"><code>{providerId}</code></p>
      {snippets.map((snippet) => (
        <article key={snippet.id} className="snippet-card">
          <h3>{t(snippet.titleKey)}</h3>
          <pre aria-label={t(snippet.titleKey)}>{snippet.sql}</pre>
          {snippet.rollback && (
            <details>
              <summary>{t('SnipRollback')}: <code>{snippet.rollback}</code></summary>
            </details>
          )}
          <div className="toolbar">
            <button type="button" className="action-button primary" onClick={() => onInsert(snippet.sql)}>
              <Icon name="execution" />
              {t('SnipInsert')}
            </button>
            <button type="button" className="action-button" onClick={() => void copy(snippet)}>
              <Icon name="copy" />
              {t('SnipCopy')}
            </button>
            {copiedId === snippet.id && <span role="status">{t('SnipCopied')}</span>}
          </div>
        </article>
      ))}
    </div>
  );
}
