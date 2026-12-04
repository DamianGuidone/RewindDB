import { useEffect, useState } from 'react';
import {
  ConnectionPanel,
  emptyConnectionValue,
  type ConnectionValue,
} from '@rewinddb/db-connection-panel';
import '@rewinddb/db-connection-panel/styles.css';
import { ApiError, api, type Engine, type Health, type Source } from './api/client';

type Catalog = {
  health: Health;
  engines: Engine[];
  sources: Source[];
};

export default function App() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [connection, setConnection] = useState<ConnectionValue>(emptyConnectionValue);
  const [submitted, setSubmitted] = useState<ConnectionValue | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);

    Promise.all([api.health(), api.engines(), api.sources()])
      .then(([health, engines, sources]) => {
        if (!controller.signal.aborted) setCatalog({ health, engines, sources });
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(
          cause instanceof ApiError
            ? cause.message
            : 'No se pudo conectar con la API de RewindDB.',
        );
      });

    return () => controller.abort();
  }, [attempt]);

  const engineOptions =
    catalog?.engines.map((engine) => ({
      id: engine.id,
      displayName: engine.displayName,
      supportsTransactionalDdl: engine.supportsTransactionalDdl,
    })) ?? [];

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <h1>RewindDB</h1>
          <p className="tagline">Aplicador seguro de scripts multi-motor</p>
        </div>
        <span className="badge">GUI web · UC-03 Fase 2</span>
      </header>

      <main className="content">
        {error && (
          <div className="error" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => setAttempt((value) => value + 1)}>
              Reintentar
            </button>
          </div>
        )}

        {!catalog && !error && (
          <p className="status" role="status">
            Cargando catálogo…
          </p>
        )}

        {catalog && (
          <>
            <section className="card summary">
              <h2>Estado del servicio</h2>
              <p>
                <strong>{catalog.health.status}</strong> · {catalog.health.engines} motores ·{' '}
                {catalog.health.sources} orígenes
              </p>
            </section>

            <section className="card connection">
              <h2>Conexión</h2>
              <ConnectionPanel
                engines={engineOptions}
                value={connection}
                onChange={setConnection}
                onSubmit={setSubmitted}
              />
              {submitted ? (
                <p className="status">
                  Valor listo para la API: <code>{submitted.providerId}</code> /{' '}
                  <code>{submitted.database}</code>
                </p>
              ) : null}
            </section>

            <div className="grid">
              <section className="card">
                <h2>Motores de base de datos</h2>
                <ul>
                  {catalog.engines.map((engine) => (
                    <li key={engine.id}>
                      <code>{engine.id}</code> — {engine.displayName}
                    </li>
                  ))}
                </ul>
              </section>

              <section className="card">
                <h2>Orígenes de código</h2>
                <ul>
                  {catalog.sources.map((source) => (
                    <li key={source.id}>
                      <code>{source.id}</code> — {source.displayName}
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </>
        )}

        <p className="note">
          Esta es la base de la nueva GUI. Avalonia sigue disponible hasta lograr paridad
          funcional (UC-03, Fase 6).
        </p>
      </main>
    </div>
  );
}
