import { useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { snippetEngines, snippetsForEngine } from '../snippets/catalog';
import { HelpButton } from './HelpButton';
import { Icon } from './Icons';

export interface SnippetsPanelProps {
  providerId: string;
  onInsert: (sql: string) => void;
  onSelectEngine: () => void;
  onOpenHelp?: (sectionId: string) => void;
}

interface CustomSnippet {
  id: string;
  engine: string;
  title: string;
  sql: string;
  rollback?: string;
}

interface PanelSnippet {
  id: string;
  title: string;
  sql: string;
  rollback?: string;
  custom: boolean;
}

function loadCustoms(): CustomSnippet[] {
  try {
    const parsed = JSON.parse(localStorage.getItem('rewinddb.customSnippets') ?? '[]') as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is CustomSnippet =>
      typeof item === 'object' && item !== null &&
      typeof (item as CustomSnippet).id === 'string' &&
      typeof (item as CustomSnippet).engine === 'string' &&
      typeof (item as CustomSnippet).title === 'string' &&
      typeof (item as CustomSnippet).sql === 'string');
  } catch {
    return [];
  }
}

/** Snippets del motor activo: buscar, insertar o copiar, nunca ejecutar solo. Incluye los propios (UC-27). */
export function SnippetsPanel({ providerId, onInsert, onSelectEngine, onOpenHelp }: SnippetsPanelProps) {
  const { t } = useI18n();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [customs, setCustoms] = useState<CustomSnippet[]>(loadCustoms);
  const [formOpen, setFormOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftEngine, setDraftEngine] = useState(providerId || 'postgresql');
  const [draftSql, setDraftSql] = useState('');
  const [draftRollback, setDraftRollback] = useState('');

  const builtins = snippetsForEngine(providerId);
  const mine = customs
    .filter((snippet) => snippet.engine.toLowerCase() === providerId.toLowerCase())
    .map((snippet): PanelSnippet => ({ ...snippet, custom: true }));

  function matches(snippet: PanelSnippet): boolean {
    const needle = filter.trim().toLowerCase();
    return !needle || `${snippet.title} ${snippet.sql}`.toLowerCase().includes(needle);
  }

  const visibleBuiltins: PanelSnippet[] = builtins
    .map((snippet) => ({
      id: snippet.id,
      title: t(snippet.titleKey),
      sql: snippet.sql,
      rollback: snippet.rollback,
      custom: false,
    }))
    .filter(matches);
  const visibleMine = mine.filter(matches);

  async function copy(snippet: PanelSnippet) {
    try {
      await navigator.clipboard.writeText(snippet.sql);
      setCopiedId(snippet.id);
    } catch {
      setCopiedId(null);
    }
  }

  function persistCustoms(next: CustomSnippet[]) {
    setCustoms(next);
    localStorage.setItem('rewinddb.customSnippets', JSON.stringify(next));
  }

  function saveCustom() {
    if (!draftTitle.trim() || !draftSql.trim()) return;
    const created: CustomSnippet = {
      id: `custom-${Date.now()}`,
      engine: draftEngine,
      title: draftTitle.trim(),
      sql: draftSql.trim(),
      rollback: draftRollback.trim() || undefined,
    };
    persistCustoms([created, ...customs]);
    setDraftTitle('');
    setDraftSql('');
    setDraftRollback('');
    setFormOpen(false);
  }

  function removeCustom(id: string) {
    persistCustoms(customs.filter((snippet) => snippet.id !== id));
  }

  function renderCard(snippet: PanelSnippet) {
    return (
      <article key={snippet.id} className="snippet-card">
        <h3>{snippet.title}</h3>
        <pre aria-label={snippet.title}>{snippet.sql}</pre>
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
          {snippet.custom && (
            <button
              type="button"
              className="action-button"
              aria-label={`${t('ConnDelete')} ${snippet.title}`}
              onClick={() => removeCustom(snippet.id)}
            >
              <Icon name="close" />
              {t('ConnDelete')}
            </button>
          )}
          {copiedId === snippet.id && <span role="status">{t('SnipCopied')}</span>}
        </div>
      </article>
    );
  }

  if (!providerId || builtins.length === 0) {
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
      <div className="panel-title-row">
        <p role="status"><code>{providerId}</code></p>
        <HelpButton sectionId="snippets" onOpenHelp={onOpenHelp} />
      </div>
      <label>
        {t('SnipSearch')}
        <input
          aria-label={t('SnipSearch')}
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        />
      </label>
      {visibleBuiltins.length === 0 && visibleMine.length === 0 && (
        <p role="status">{t('SnipNoResults')}</p>
      )}
      {visibleBuiltins.map(renderCard)}
      {mine.length > 0 && <h3>{t('SnipMySnippets')}</h3>}
      {visibleMine.map(renderCard)}

      <button
        type="button"
        className="action-button"
        aria-expanded={formOpen}
        onClick={() => {
          setDraftEngine(providerId);
          setFormOpen((current) => !current);
        }}
      >
        <Icon name="save" />
        {t('SnipNew')}
      </button>
      {formOpen && (
        <div className="stack">
          <label>
            {t('SnipTitle')}
            <input
              aria-label={t('SnipTitle')}
              value={draftTitle}
              onChange={(event) => setDraftTitle(event.target.value)}
            />
          </label>
          <label>
            {t('WebEngine')}
            <select
              aria-label={t('WebEngine')}
              value={draftEngine}
              onChange={(event) => setDraftEngine(event.target.value)}
            >
              {snippetEngines.map((engine) => (
                <option key={engine} value={engine}>{engine}</option>
              ))}
            </select>
          </label>
          <label>
            {t('SnipSql')}
            <textarea
              aria-label={t('SnipSql')}
              className="sql-fallback"
              value={draftSql}
              onChange={(event) => setDraftSql(event.target.value)}
            />
          </label>
          <label>
            {t('SnipRollback')}
            <input
              aria-label={t('SnipRollback')}
              value={draftRollback}
              onChange={(event) => setDraftRollback(event.target.value)}
            />
          </label>
          <div className="toolbar">
            <button
              type="button"
              className="action-button primary"
              disabled={!draftTitle.trim() || !draftSql.trim()}
              onClick={saveCustom}
            >
              <Icon name="save" />
              {t('WbSave')}
            </button>
            <button type="button" className="action-button" onClick={() => setFormOpen(false)}>
              <Icon name="close" />
              {t('WebCancel')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
