import type { Plan, Script, ScriptContent } from '../api/client';

/** Pasos de la pantalla, en el mismo orden que el flujo de UC-03. */
export type Step = 'origen' | 'plan' | 'conexion' | 'editor' | 'ejecucion' | 'prueba';

/** Las etiquetas son claves i18n: el texto se resuelve en la vista. */
export const steps: ReadonlyArray<{ id: Step; labelKey: string }> = [
  { id: 'origen', labelKey: 'WebStepSource' },
  { id: 'plan', labelKey: 'WebStepPlan' },
  { id: 'conexion', labelKey: 'WebStepConnection' },
  { id: 'editor', labelKey: 'WebStepEditor' },
  { id: 'ejecucion', labelKey: 'WebStepExecution' },
  { id: 'prueba', labelKey: 'WebStepTrial' },
];

export interface AppState {
  step: Step;
  scriptsFolder: string;
  rollbackFolder: string;
  sourceFolder: string | null;
  plan: Plan | null;
  selectedScript: Script | null;
  scriptPath: string | null;
  scriptContent: string;
  rollbackContent: string;
}

export const initialState: AppState = {
  step: 'origen',
  scriptsFolder: '',
  rollbackFolder: '',
  sourceFolder: null,
  plan: null,
  selectedScript: null,
  scriptPath: null,
  scriptContent: '',
  rollbackContent: '',
};

export type AppAction =
  | { type: 'step'; step: Step }
  | { type: 'folders'; scripts: string; rollback: string; source?: string }
  | { type: 'plan'; plan: Plan }
  | { type: 'script'; script: Script }
  | { type: 'content'; script: ScriptContent | null; rollback: ScriptContent | null }
  | { type: 'reset' };

export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'step':
      return { ...state, step: action.step };
    case 'folders':
      return {
        ...state,
        scriptsFolder: action.scripts,
        rollbackFolder: action.rollback,
        sourceFolder: action.source ?? state.sourceFolder,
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
