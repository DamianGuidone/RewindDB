import { useI18n } from '../i18n/I18nProvider';
import {
  ConnectionPanel,
  emptyConnectionValue,
  type ConnectionValue,
} from '@rewinddb/db-connection-panel';
import { connectionFromProfile, type Engine, type Profile, type Project } from '../api/client';

export interface ConnectionFieldsProps {
  engines: Engine[];
  profiles: Profile[];
  projects: Project[];
  value: ConnectionValue;
  onChange: (value: ConnectionValue) => void;
  onProject?: (project: Project) => void;
}

/** Catálogo guardado + panel reutilizable. Nunca muestra ni envía passwords. */
export function ConnectionFields({
  engines,
  profiles,
  projects,
  value,
  onChange,
  onProject,
}: ConnectionFieldsProps) {
  const { t } = useI18n();
  const engineOptions = engines.map((engine) => ({
    id: engine.id,
    displayName: engine.displayName,
    supportsTransactionalDdl: engine.supportsTransactionalDdl,
    statementTerminator: engine.statementTerminator,
    notes: engine.notes,
  }));

  return (
    <section className="card" aria-labelledby="connection-title">
      <h2 id="connection-title">{t('WebStepConnection')}</h2>
      <div className="grid">
        <label>
          {t('WebSavedProfile')}
          <select
            aria-label={t('WebSavedProfile')}
            defaultValue=""
            onChange={(event) => {
              const profile = profiles.find((item) => item.name === event.target.value);
              if (profile) onChange(connectionFromProfile(profile));
            }}
          >
            <option value="">{t('WebChooseProfile')}</option>
            {profiles.map((profile) => (
              <option key={profile.name} value={profile.name}>
                {profile.name} ({profile.providerId})
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('WebSavedProject')}
          <select
            aria-label={t('WebSavedProject')}
            defaultValue=""
            onChange={(event) => {
              const project = projects.find((item) => item.name === event.target.value);
              if (project) onProject?.(project);
            }}
          >
            <option value="">{t('WebChooseProject')}</option>
            {projects.map((project) => (
              <option key={project.name} value={project.name}>{project.name}</option>
            ))}
          </select>
        </label>
      </div>
      <ConnectionPanel
        engines={engineOptions}
        value={value.providerId ? value : emptyConnectionValue}
        onChange={onChange}
        labels={{
          title: t('WebDatabaseConnection'),
          engine: t('WebEngine'),
          submit: t('UiApply'),
          loading: t('WebApplying'),
          noEngines: t('WebNoEngines'),
          required: t('WebRequired'),
          invalidNumber: t('WebInvalidNumber'),
          unknownEngine: t('WebUnknownEngine'),
        }}
      />
    </section>
  );
}
