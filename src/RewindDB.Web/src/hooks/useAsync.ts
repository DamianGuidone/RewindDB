import { useCallback, useRef, useState } from 'react';
import { ApiError } from '../api/client';

export interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

export function errorMessage(cause: unknown): string {
  if (cause instanceof ApiError) return cause.message;
  return cause instanceof Error ? cause.message : 'Error inesperado.';
}

/**
 * Ejecuta una promesa y mantiene carga/error. Sólo el último `run` gana:
 * las respuestas tardías de ejecuciones anteriores se descartan.
 * La función se guarda en un ref para que `run` sea estable aunque el
 * componente pase lambdas nuevas en cada render.
 */
export function useAsync<T, A extends unknown[]>(fn: (...args: A) => Promise<T>) {
  const [state, setState] = useState<AsyncState<T>>({ data: null, loading: false, error: null });
  const fnRef = useRef(fn);
  const generation = useRef(0);
  fnRef.current = fn;

  const run = useCallback(async (...args: A): Promise<T> => {
    const current = ++generation.current;
    setState((previous) => ({ ...previous, loading: true, error: null }));
    try {
      const data = await fnRef.current(...args);
      if (current === generation.current) setState({ data, loading: false, error: null });
      return data;
    } catch (cause: unknown) {
      if (current === generation.current) {
        setState({ data: null, loading: false, error: errorMessage(cause) });
      }
      throw cause;
    }
  }, []);

  return { ...state, run, setData: (data: T | null) => setState({ data, loading: false, error: null }) };
}
