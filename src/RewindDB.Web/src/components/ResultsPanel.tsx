import type { ReactNode } from 'react';

export interface ResultsPanelProps {
  title: string;
  status?: string;
  messages?: readonly string[];
  details?: ReactNode;
}

/** Panel de resultados compartido por ejecución, preview y prueba. */
export function ResultsPanel({ title, status, messages = [], details }: ResultsPanelProps) {
  return (
    <section className="card results" aria-labelledby="results-title">
      <h2 id="results-title">{title}</h2>
      {status && <p role="status">{status}</p>}
      {details}
      {messages.length > 0 && (
        <ul className="messages">
          {messages.map((message, index) => (
            <li key={index}>{message}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
