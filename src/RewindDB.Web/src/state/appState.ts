import type { Plan, Script, ScriptContent } from '../api/client';
import type { IconName } from '../components/Icons';
import type { DockZone } from '../layout/layoutState';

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

/**
 * UC-40a: registro único de paneles. La barra de actividad, la barra de
 * tareas y el docking leen de acá: zona por defecto y tamaño por defecto.
 */
export interface PanelDefinition {
  id: PanelId;
  labelKey: string;
  icon: IconName;
  zone: DockZone;
  defaultWidth?: number;
  defaultHeight?: number;
}

export const panels: ReadonlyArray<PanelDefinition> = [
  { id: 'files', labelKey: 'WbFilesTitle', icon: 'files', zone: 'left', defaultWidth: 280 },
  { id: 'sources', labelKey: 'WbSourcesTitle', icon: 'sources', zone: 'left', defaultWidth: 280 },
  { id: 'plan', labelKey: 'WbPlanTitle', icon: 'plan', zone: 'right', defaultWidth: 460 },
  { id: 'snippets', labelKey: 'WbSnippetsTitle', icon: 'snippets', zone: 'left', defaultWidth: 280 },
  { id: 'connection', labelKey: 'WbConnectionTitle', icon: 'connection', zone: 'left', defaultWidth: 280 },
  { id: 'editor', labelKey: 'WbEditorTitle', icon: 'editor', zone: 'center' },
  { id: 'execution', labelKey: 'WbExecutionTitle', icon: 'execution', zone: 'bottom', defaultHeight: 220 },
  { id: 'trial', labelKey: 'WbTrialTitle', icon: 'trial', zone: 'bottom', defaultHeight: 220 },
  { id: 'history', labelKey: 'WbHistoryTitle', icon: 'history', zone: 'left', defaultWidth: 280 },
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
