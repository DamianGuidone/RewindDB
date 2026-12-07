import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';

export interface Command {
  id: string;
  label: string;
  run: () => void;
}

export interface CommandPaletteProps {
  open: boolean;
  commands: Command[];
  onClose: () => void;
}

/** Paleta tipo Ctrl+Shift+P: acciones al alcance del teclado, sin menús guiados. */
export function CommandPalette({ open, commands, onClose }: CommandPaletteProps) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      input.current?.focus();
    }
  }, [open]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? commands.filter((command) => command.label.toLowerCase().includes(needle)) : commands;
  }, [commands, query]);

  if (!open) return null;

  function execute(command: Command) {
    command.run();
    onClose();
  }

  return (
    <div className="palette-backdrop" onMouseDown={onClose}>
      <div
        className="palette"
        role="dialog"
        aria-modal="true"
        aria-label={t('WbCommands')}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <input
          ref={input}
          aria-label={t('WbCommandSearch')}
          value={query}
          placeholder={t('WbCommandSearch')}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') onClose();
            if (event.key === 'Enter' && filtered[0]) execute(filtered[0]);
          }}
        />
        {filtered.length === 0 ? (
          <p role="status">{t('WbNoCommands')}</p>
        ) : (
          <ul>
            {filtered.map((command) => (
              <li key={command.id}>
                <button type="button" onClick={() => execute(command)}>{command.label}</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
