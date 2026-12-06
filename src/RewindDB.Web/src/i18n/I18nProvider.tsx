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
export type Messages = Record<string, string>;
export type TranslateParams = Record<string, string | number> | Array<string | number>;

const catalogs: Record<Culture, Messages> = { es: es as Messages, en: en as Messages };

export interface I18nValue {
  culture: Culture;
  setCulture: (culture: Culture) => void;
  /** Busca en la cultura activa; fallback a es-AR y, por último, a la clave. */
  t: (key: string, params?: TranslateParams) => string;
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

export function I18nProvider({ children }: { children: ReactNode }) {
  const [culture, setCultureState] = useState<Culture>(initialCulture);
  const [highContrast, setHighContrastState] = useState(
    () => localStorage.getItem('rewinddb.contrast') === 'high',
  );

  useEffect(() => {
    document.documentElement.lang = culture === 'en' ? 'en' : 'es-AR';
    localStorage.setItem('rewinddb.culture', culture);
  }, [culture]);

  useEffect(() => {
    document.documentElement.dataset.contrast = highContrast ? 'high' : 'normal';
    localStorage.setItem('rewinddb.contrast', highContrast ? 'high' : 'normal');
  }, [highContrast]);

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
      highContrast,
      setHighContrast: setHighContrastState,
    }),
    [culture, t, highContrast],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

const fallback: I18nValue = {
  culture: 'es',
  setCulture: () => undefined,
  t: (key, params) => interpolate((es as Messages)[key] ?? key, params),
  highContrast: false,
  setHighContrast: () => undefined,
};

/** Funciona fuera del provider (tests, Storybook u otros proyectos). */
export function useI18n(): I18nValue {
  return useContext(I18nContext) ?? fallback;
}
