import type { Plan, Script, ScriptContent } from '../api/client';

/** Paneles del workbench: siempre accesibles, sin flujo guiado. */
export type PanelId =
  | 'files'
  | 'sources'
  | 'plan'
  | 'connection'
  | 'editor'
  | 'execution'
  | 'trial'
  | 'history';

export const panels: ReadonlyArray<{ id: PanelId; labelKey: string }> = [
  { id: 'files', labelKey: 'WbFilesTitle' },
  { id: 'sources', labelKey: 'WbSourcesTitle' },
  { id: 'plan', labelKey: 'WbPlanTitle' },
  { id: 'connection', labelKey: 'WbConnectionTitle' },
  { id: 'editor', labelKey: 'WbEditorTitle' },
  { id: 'execution', labelKey: 'WbExecutionTitle' },
  { id: 'trial', labelKey: 'WbTrialTitle' },
  { id: 'history', labelKey: 'WbHistoryTitle' },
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
  | { type: 'plan'; plan: Plan }
  | { type: 'script'; script: Script }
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
    case 'plan':
      return { ...state, plan: action.plan, selectedScript: null, scriptPath: null };
    case 'script':
      return { ...state, selectedScript: action.script };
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
