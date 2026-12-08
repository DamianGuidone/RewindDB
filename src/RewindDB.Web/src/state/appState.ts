import type { Plan, Script, ScriptContent } from '../api/client';
import type { IconName } from '../components/Icons';

/** Paneles del workbench: siempre accesibles, sin flujo guiado. */
export type PanelId =
  | 'files'
  | 'sources'
  | 'plan'
  | 'snippets'
  | 'connection'
  | 'editor'
  | 'execution'
  | 'trial'
  | 'history';

export const panels: ReadonlyArray<{ id: PanelId; labelKey: string; icon: IconName }> = [
  { id: 'files', labelKey: 'WbFilesTitle', icon: 'files' },
  { id: 'sources', labelKey: 'WbSourcesTitle', icon: 'sources' },
  { id: 'plan', labelKey: 'WbPlanTitle', icon: 'plan' },
  { id: 'snippets', labelKey: 'WbSnippetsTitle', icon: 'snippets' },
  { id: 'connection', labelKey: 'WbConnectionTitle', icon: 'connection' },
  { id: 'editor', labelKey: 'WbEditorTitle', icon: 'editor' },
  { id: 'execution', labelKey: 'WbExecutionTitle', icon: 'execution' },
  { id: 'trial', labelKey: 'WbTrialTitle', icon: 'trial' },
  { id: 'history', labelKey: 'WbHistoryTitle', icon: 'history' },
];

export interface AppState {
  scriptsFolder: string;
  rollbackFolder: string;
  sourceFolder: string | null;
  /** Rutas canónicas elegidas en el origen local; null = todas. */
  selectedPaths: string[] | null;
  plan: Plan | null;
  selectedScript: Script | null;
  scriptPath: string | null;
  scriptContent: string;
  rollbackContent: string;
}

export const initialState: AppState = {
  scriptsFolder: '',
  rollbackFolder: '',
  sourceFolder: null,
  selectedPaths: null,
  plan: null,
  selectedScript: null,
  scriptPath: null,
  scriptContent: '',
  rollbackContent: '',
};

export type AppAction =
  | {
      type: 'folders';
      scripts: string;
      rollback: string;
      source?: string;
      selectedPaths?: string[] | null;
    }
  | { type: 'selection'; selectedPaths: string[] | null }
  | { type: 'plan'; plan: Plan }
  | { type: 'planRefreshed'; plan: Plan }
  | { type: 'script'; script: Script | null }
  | { type: 'content'; script: ScriptContent | null; rollback: ScriptContent | null }
  | { type: 'reset' };

export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'folders':
      return {
        ...state,
        scriptsFolder: action.scripts,
        rollbackFolder: action.rollback,
        sourceFolder: action.source ?? state.sourceFolder,
        selectedPaths: action.selectedPaths ?? null,
        plan: null,
        selectedScript: null,
        scriptPath: null,
        scriptContent: '',
        rollbackContent: '',
      };
    case 'selection':
      return { ...state, selectedPaths: action.selectedPaths };
    case 'plan':
      return { ...state, plan: action.plan, selectedScript: null, scriptPath: null };
    case 'planRefreshed':
      // UC-20: refresco tras guardar sin perder el documento abierto ni su contenido.
      return { ...state, plan: action.plan };
    case 'script':
      return {
        ...state,
        selectedScript: action.script,
        scriptPath: action.script?.path ?? null,
        scriptContent: '',
        rollbackContent: '',
      };
    case 'content':
      return {
        ...state,
        scriptPath: action.script?.path ?? null,
        scriptContent: action.script?.content ?? '',
        rollbackContent: action.rollback?.content ?? '',
      };
    case 'reset':
      return initialState;
  }
}
