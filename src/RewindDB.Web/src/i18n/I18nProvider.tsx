import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import es from './messages.es.json';
import en from './messages.en.json';

export type Culture = 'es' | 'en';
/** UC-47: apariencia — oscuro (default), claro o alto contraste. */
export type ThemeId = 'dark' | 'light' | 'high';

/** Nombre del tema de Monaco por apariencia. El claro usa `rewinddb-light`
 * (definido en `monacoSetup`, fondo papel suave) y no el `vs` blanco puro. */
export function monacoThemeFor(theme: ThemeId): string {
  return theme === 'high' ? 'hc-black' : theme === 'light' ? 'rewinddb-light' : 'vs-dark';
}
export type Messages = Record<string, string>;
export type TranslateParams = Record<string, string | number> | Array<string | number>;

const catalogs: Record<Culture, Messages> = { es: es as Messages, en: en as Messages };

export interface I18nValue {
  culture: Culture;
  setCulture: (culture: Culture) => void;
  /** Busca en la cultura activa; fallback a es-AR y, por último, a la clave. */
  t: (key: string, params?: TranslateParams) => string;
  /** UC-47: theme activo (`high` = alto contraste). */
  theme: ThemeId;
  setTheme: (theme: ThemeId) => void;
  /** Derivado de `theme === 'high'` (compatibilidad con consumidores previos). */
  highContrast: boolean;
  setHighContrast: (value: boolean) => void;
}

const I18nContext = createContext<I18nValue | null>(null);

export function interpolate(template: string, params?: TranslateParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)(?::([^}]+))?\}/g, (_match, name: string, format?: string) => {
    const key = /^\d+$/.test(name) ? Number(name) : name;
    const value = Array.isArray(params) ? params[key as number] : params[name];
    if (value === undefined) return `{${name}${format ? `:${format}` : ''}}`;
    if (format?.startsWith('F')) {
      const decimals = Number(format.slice(1)) || 2;
      return Number(value).toFixed(decimals);
    }
    return String(value);
  });
}

function initialCulture(): Culture {
  const saved = localStorage.getItem('rewinddb.culture');
  if (saved === 'es' || saved === 'en') return saved;
  return navigator.language.toLowerCase().startsWith('en') ? 'en' : 'es';
}

function initialTheme(): ThemeId {
  const saved = localStorage.getItem('rewinddb.theme');
  if (saved === 'dark' || saved === 'light' || saved === 'high') return saved;
  // Migración desde la preferencia previa de alto contraste.
  return localStorage.getItem('rewinddb.contrast') === 'high' ? 'high' : 'dark';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [culture, setCultureState] = useState<Culture>(initialCulture);
  const [theme, setThemeState] = useState<ThemeId>(initialTheme);
  const highContrast = theme === 'high';

  const setHighContrast = useCallback((value: boolean) => {
    setThemeState(value ? 'high' : 'dark');
  }, []);

  useEffect(() => {
    document.documentElement.lang = culture === 'en' ? 'en' : 'es-AR';
    localStorage.setItem('rewinddb.culture', culture);
  }, [culture]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.contrast = theme === 'high' ? 'high' : 'normal';
    localStorage.setItem('rewinddb.theme', theme);
    localStorage.setItem('rewinddb.contrast', theme === 'high' ? 'high' : 'normal');
  }, [theme]);

  const t = useCallback(
    (key: string, params?: TranslateParams) =>
      interpolate(catalogs[culture][key] ?? catalogs.es[key] ?? key, params),
    [culture],
  );

  const value = useMemo<I18nValue>(
    () => ({
      culture,
      setCulture: setCultureState,
      t,
      theme,
      setTheme: setThemeState,
      highContrast,
      setHighContrast,
    }),
    [culture, t, theme, highContrast, setHighContrast],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

const fallback: I18nValue = {
  culture: 'es',
  setCulture: () => undefined,
  t: (key, params) => interpolate((es as Messages)[key] ?? key, params),
  theme: 'dark',
  setTheme: () => undefined,
  highContrast: false,
  setHighContrast: () => undefined,
};

/** Funciona fuera del provider (tests, Storybook u otros proyectos). */
export function useI18n(): I18nValue {
  return useContext(I18nContext) ?? fallback;
}
