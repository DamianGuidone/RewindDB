/** Historial local de ejecuciones. Nunca guarda credenciales. */

const KEY = 'rewinddb.history';
const MAX = 50;

export interface HistoryEntry {
  id: string;
  at: string;
  providerId: string;
  database: string;
  scriptsFolder: string;
  rollbackFolder: string;
  selectedPaths: string[] | null;
  executed: number;
  errors: number;
  success: boolean;
  elapsedSeconds: number;
  messages: string[];
}

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HistoryEntry[]).slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function appendHistory(entry: HistoryEntry): HistoryEntry[] {
  const next = [entry, ...loadHistory()].slice(0, MAX);
  localStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export function clearHistory(): HistoryEntry[] {
  localStorage.removeItem(KEY);
  return [];
}
