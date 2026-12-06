import { useI18n } from '../i18n/I18nProvider';
import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';

export interface AiPanelProps {
  scriptPath: string | null;
  providerId: string;
  onInsert?: (sql: string) => void;
}

/** Sugerencia de rollback revisable. Nunca se aplica automáticamente. */
export function AiPanel({ scriptPath, providerId, onInsert }: AiPanelProps) {
  const { t } = useI18n();
  const suggest = useAsync(async () =>
    api.suggest({ scriptPath: scriptPath ?? '', providerId }));

  async function onSuggest() {
    if (!scriptPath) return;
    try {
      await suggest.run();
    } catch {
      // useAsync ya expone el mensaje en suggest.error
    }
  }

  const data = suggest.data;

  return (
    <section className="card" aria-labelledby="ai-title">
      <h2 id="ai-title">{t('WebAiTitle')}</h2>
      <p className="note">{t('WebAiNote')}</p>
      <button type="button" onClick={onSuggest} disabled={!scriptPath || suggest.loading}>
        {suggest.loading ? t('WebSuggesting') : t('UiSuggest')}
      </button>
      {suggest.error && <p role="alert" className="error-text">{suggest.error}</p>}
      {data && (
        <div className="stack">
          <p role="status">
            {t('WebModel')} <code>{data.model}</code> · {data.isVerified ? t('WebVerified') : t('WebUnverified')}
            {data.cannotReverse ? ` · ${t('WebCannotReverse')}` : ''}
          </p>
          <textarea className="sql-fallback" aria-label={t('WebSuggestedRollback')} value={data.sql} readOnly />
          {data.notes.length > 0 && <ul className="messages">{data.notes.map((note, i) => <li key={i}>{note}</li>)}</ul>}
          {onInsert && (
            <button type="button" onClick={() => onInsert(data.sql)}>{t('WebInsertEditor')}</button>
          )}
        </div>
      )}
    </section>
  );
}
