import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ConnectionPanel,
  emptyConnectionValue,
  type ConnectionField,
  type ConnectionValue,
} from '@rewinddb/db-connection-panel';
import {
  api,
  connectionFromProfile,
  connectionFromValue,
  type Engine,
  type Profile,
  type Project,
} from '../api/client';
import { errorMessage } from '../hooks/useAsync';
import { useI18n } from '../i18n/I18nProvider';
import { HelpButton } from './HelpButton';
import { Icon } from './Icons';

export interface ConnectionFieldsProps {
  engines: Engine[];
  profiles: Profile[];
  projects: Project[];
  value: ConnectionValue;
  onChange: (value: ConnectionValue) => void;
  onProject?: (project: Project) => void;
  onProfilesChange?: (profiles: Profile[]) => void;
  onProjectsChange?: (projects: Project[]) => void;
  onOpenHelp?: (sectionId: string) => void;
}

const emptyProject: Project = {
  name: '',
  connectionProfileName: '',
  database: '',
  scriptsFolder: '',
  rollbackFolder: '',
  logsFolder: '',
  enabled: true,
};

/**
 * Conexión reutilizable + gestión de perfiles/proyectos guardados.
 * Nunca muestra ni envía passwords: el secreto se resuelve en el servidor.
 */
export function ConnectionFields({
  engines,
  profiles,
  projects,
  value,
  onChange,
  onProject,
  onProfilesChange,
  onProjectsChange,
  onOpenHelp,
}: ConnectionFieldsProps) {
  const { t } = useI18n();
  const [profileName, setProfileName] = useState('');
  const [projectDraft, setProjectDraft] = useState<Project>(emptyProject);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [testBusy, setTestBusy] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
  // UC-48: la gestión (crear/editar/eliminar) vive en un diálogo aparte; el
  // panel muestra sólo la selección de la conexión activa.
  const [manageOpen, setManageOpen] = useState(false);

  useEffect(() => {
    if (!manageOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setManageOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [manageOpen]);

  // UC-18: campos localizados (el paquete ya no impone sus textos en español).
  const fields: ConnectionField[] = [
    { key: 'server', label: t('UiServer'), placeholder: 'localhost', required: true, autoComplete: 'off' },
    { key: 'database', label: t('UiDatabase'), placeholder: 'db', required: true },
    { key: 'userName', label: t('UiUser'), placeholder: 'user' },
    { key: 'loginTimeoutSeconds', label: t('ConnLoginTimeout'), kind: 'number', min: 1, placeholder: '5' },
    { key: 'queryTimeoutSeconds', label: t('ConnQueryTimeout'), kind: 'number', min: 1, placeholder: '600' },
  ];

  function handleChange(next: ConnectionValue) {
    setTestResult(null);
    setTestError(null);
    onChange(next);
  }

  async function testConnection(next: ConnectionValue) {
    setTestBusy(true);
    setTestResult(null);
    setTestError(null);
    try {
      const result = await api.testConnection(connectionFromValue(next));
      setTestResult(
        `${result.detail} · ${result.ddlReversible ? t('ConnDdlReversible') : t('ConnDdlNotReversible')}`,
      );
    } catch (cause) {
      setTestError(errorMessage(cause));
    } finally {
      setTestBusy(false);
    }
  }

  const engineOptions = engines.map((engine) => ({
    id: engine.id,
    displayName: engine.displayName,
    supportsTransactionalDdl: engine.supportsTransactionalDdl,
    statementTerminator: engine.statementTerminator,
    notes: engine.notes,
  }));

  async function run(task: () => Promise<void>, success: string) {
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      await task();
      setStatus(success);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile() {
    if (!profileName.trim()) {
      setError(t('WebRequired', { field: t('ConnSaveProfileAs') }));
      return;
    }
    if (!value.providerId || !value.server.trim() || !value.database.trim()) {
      setError(t('ConnCompleteConnection'));
      return;
    }
    const connection = connectionFromValue(value);
    await run(async () => {
      const saved = await api.saveProfile({
        name: profileName.trim(),
        providerId: connection.providerId,
        server: connection.server,
        database: connection.database,
        authentication: connection.userName ? 'UserPassword' : 'Integrated',
        userName: connection.userName || null,
        loginTimeoutSeconds: connection.loginTimeoutSeconds ?? 5,
        queryTimeoutSeconds: connection.queryTimeoutSeconds ?? 600,
      });
      onProfilesChange?.(saved);
    }, t('ConnProfileSaved'));
  }

  async function removeProfile(profile: Profile) {
    await run(async () => {
      onProfilesChange?.(await api.deleteProfile(profile.name));
    }, t('ConnProfileDeleted'));
  }

  function updateProject<K extends keyof Project>(field: K, next: Project[K]) {
    setProjectDraft((current) => ({ ...current, [field]: next }));
  }

  function chooseProjectProfile(name: string) {
    const profile = profiles.find((item) => item.name === name);
    setProjectDraft((current) => ({
      ...current,
      connectionProfileName: name,
      database: profile ? profile.database : current.database,
    }));
  }

  async function saveProject() {
    if (!projectDraft.name.trim() || !projectDraft.scriptsFolder.trim()) {
      setError(t('ConnProjectRequired'));
      return;
    }
    await run(async () => {
      const saved = await api.saveProject({
        ...projectDraft,
        name: projectDraft.name.trim(),
        scriptsFolder: projectDraft.scriptsFolder.trim(),
      });
      onProjectsChange?.(saved);
    }, t('ConnProjectSaved'));
  }

  async function removeProject(project: Project) {
    await run(async () => {
      onProjectsChange?.(await api.deleteProject(project.name));
      if (projectDraft.name === project.name) setProjectDraft(emptyProject);
    }, t('ConnProjectDeleted'));
  }

  function useProject(project: Project) {
    setProjectDraft({ ...project });
    onProject?.(project);
  }

  return (
    <section className="card connection-fields" aria-labelledby="connection-title">
      <div className="panel-title-row">
        <h2 id="connection-title">{t('WebStepConnection')}</h2>
        <HelpButton sectionId="first" onOpenHelp={onOpenHelp} />
      </div>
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
              if (project) useProject(project);
            }}
          >
            <option value="">{t('WebChooseProject')}</option>
            {projects.map((project) => (
              <option key={project.name} value={project.name}>{project.name}</option>
            ))}
          </select>
        </label>
      </div>
      {value.providerId && (
        <p className="note" role="status">
          {engines.find((engine) => engine.id === value.providerId)?.displayName ?? value.providerId}
          {value.server ? ` · ${value.server}` : ''}
          {value.database ? `/${value.database}` : ''}
        </p>
      )}
      <div className="toolbar">
        <button
          type="button"
          className="action-button"
          onClick={() => setManageOpen(true)}
        >
          <Icon name="connection" />
          {t('ConnManageOpen')}
        </button>
      </div>

      {manageOpen && createPortal(
        <div className="palette-backdrop" onMouseDown={() => setManageOpen(false)}>
          <div
            className="manual-dialog connection-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={t('ConnManageTitle')}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header className="manual-header">
              <div>
                <h2>{t('ConnManageTitle')}</h2>
              </div>
              <button type="button" autoFocus aria-label={t('WebCancel')} onClick={() => setManageOpen(false)}>×</button>
            </header>
            {error && (
              <p className="error-text" role="alert">
                {error}
              </p>
            )}
            {status && (
              <p className="note" role="status">
                {status}
              </p>
            )}
      <ConnectionPanel
        engines={engineOptions}
        fields={fields}
        value={value.providerId ? value : emptyConnectionValue}
        onChange={handleChange}
        onSubmit={(next) => void testConnection(next)}
        loading={testBusy}
        labels={{
          title: t('WebDatabaseConnection'),
          engine: t('WebEngine'),
          submit: t('ConnTestConnection'),
          loading: t('ConnTestConnection'),
          noEngines: t('WebNoEngines'),
          required: t('WebRequired'),
          invalidNumber: t('WebInvalidNumber'),
          unknownEngine: t('WebUnknownEngine'),
        }}
      />
      {testResult && (
        <p role="status" className="note">
          {testResult}
        </p>
      )}
      {testError && (
        <p role="alert" className="error-text">
          {testError}
        </p>
      )}

      <div className="connection-manage">
        <label>
          {t('ConnSaveProfileAs')}
          <input
            value={profileName}
            onChange={(event) => setProfileName(event.target.value)}
            placeholder="local"
            autoComplete="off"
          />
        </label>
        <button type="button" className="action-button" onClick={() => void saveProfile()} disabled={busy}>
          <Icon name="save" />
          {t('ConnSaveProfile')}
        </button>
        <p className="note">{t('ConnNoPasswordNote')}</p>
      </div>

      <h3>{t('ConnSavedProfiles')}</h3>
      {profiles.length === 0 ? (
        <p className="note">{t('ConnNoProfiles')}</p>
      ) : (
        <ul className="saved-list">
          {profiles.map((profile) => (
            <li key={profile.name}>
              <div>
                <strong>{profile.name}</strong>
                <span>
                  {profile.providerId} · {profile.server}/{profile.database}
                  {profile.userName ? ` · ${profile.userName}` : ''}
                </span>
              </div>
              <div className="toolbar">
                <button
                  type="button"
                  className="action-button"
                  aria-label={`${t('ConnUse')} ${profile.name}`}
                  onClick={() => onChange(connectionFromProfile(profile))}
                >
                  <Icon name="check" />
                  {t('ConnUse')}
                </button>
                <button
                  type="button"
                  className="action-button"
                  aria-label={`${t('ConnDelete')} ${profile.name}`}
                  onClick={() => void removeProfile(profile)}
                  disabled={busy}
                >
                  <Icon name="close" />
                  {t('ConnDelete')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h3>{t('WebProjectName')}</h3>
      <div className="grid project-fields">
        <label>
          {t('ConnProjectName')}
          <input
            value={projectDraft.name}
            onChange={(event) => updateProject('name', event.target.value)}
            autoComplete="off"
          />
        </label>
        <label>
          {t('ConnProjectProfile')}
          <select
            value={projectDraft.connectionProfileName}
            onChange={(event) => chooseProjectProfile(event.target.value)}
          >
            <option value="">—</option>
            {profiles.map((profile) => (
              <option key={profile.name} value={profile.name}>{profile.name}</option>
            ))}
          </select>
        </label>
        <label>
          {t('ConnDatabase')}
          <input
            value={projectDraft.database}
            onChange={(event) => updateProject('database', event.target.value)}
            autoComplete="off"
          />
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={projectDraft.enabled}
            onChange={(event) => updateProject('enabled', event.target.checked)}
          />
          {t('ConnProjectEnabled')}
        </label>
        <label>
          {t('WebScriptsFolder')}
          <input
            value={projectDraft.scriptsFolder}
            onChange={(event) => updateProject('scriptsFolder', event.target.value)}
            placeholder="C:\scripts"
            autoComplete="off"
          />
        </label>
        <label>
          {t('WebRollbackFolder')}
          <input
            value={projectDraft.rollbackFolder}
            onChange={(event) => updateProject('rollbackFolder', event.target.value)}
            autoComplete="off"
          />
        </label>
        <label>
          {t('ConnLogsFolder')}
          <input
            value={projectDraft.logsFolder}
            onChange={(event) => updateProject('logsFolder', event.target.value)}
            autoComplete="off"
          />
        </label>
      </div>
      <div className="toolbar">
        <button type="button" className="action-button" onClick={() => void saveProject()} disabled={busy}>
          <Icon name="save" />
          {t('ConnSaveProject')}
        </button>
      </div>

      <h3>{t('ConnSavedProjects')}</h3>
      {projects.length === 0 ? (
        <p className="note">{t('ConnNoProjects')}</p>
      ) : (
        <ul className="saved-list">
          {projects.map((project) => (
            <li key={project.name}>
              <div>
                <strong>{project.name}</strong>
                <span>
                  {project.connectionProfileName || '—'} · {project.scriptsFolder || '—'}
                </span>
              </div>
              <div className="toolbar">
                <button
                  type="button"
                  className="action-button"
                  aria-label={`${t('ConnUse')} ${project.name}`}
                  onClick={() => useProject(project)}
                >
                  <Icon name="check" />
                  {t('ConnUse')}
                </button>
                <button
                  type="button"
                  className="action-button"
                  aria-label={`${t('ConnDelete')} ${project.name}`}
                  onClick={() => void removeProject(project)}
                  disabled={busy}
                >
                  <Icon name="close" />
                  {t('ConnDelete')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
          </div>
        </div>, document.body)}
    </section>
  );
}
