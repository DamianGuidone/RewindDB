import type { Plan, Script, ScriptContent } from '../api/client';

/** Pasos de la pantalla, en el mismo orden que el flujo de UC-03. */
export type Step = 'origen' | 'plan' | 'conexion' | 'editor' | 'ejecucion' | 'prueba';

export const steps: ReadonlyArray<{ id: Step; label: string }> = [
  { id: 'origen', label: '1. Origen' },
  { id: 'plan', label: '2. Plan' },
  { id: 'conexion', label: '3. Conexión' },
  { id: 'editor', label: '4. Editor' },
  { id: 'ejecucion', label: '5. Ejecución' },
  { id: 'prueba', label: '6. Prueba' },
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
