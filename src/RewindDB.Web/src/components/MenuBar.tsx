import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import type { Command } from './CommandPalette';

export interface MenuEntry {
  commandId?: string;
  separator?: boolean;
  /** UC-42b: marca ✓ visible cuando el panel/comando está activo. */
  checked?: boolean;
  /** UC-42b: atajo visible junto al ítem (p. ej. `Ctrl+S`). */
  shortcut?: string;
}

export interface MenuDefinition {
  id: string;
  labelKey: string;
  entries: MenuEntry[];
}

export interface MenuBarProps {
  menus: MenuDefinition[];
  commands: Command[];
  /** UC-46: marca al principio de la fila (sustituye a la cabecera eliminada). */
  brand?: ReactNode;
  /** UC-46: herramientas al final derecho de la fila del menú. */
  rightSlot?: ReactNode;
}

/** UC-42b: mnemónico de un label (primera letra libre sin repetir). */
export function mnemonicFor(label: string, taken: Set<string>): string | undefined {
  for (const ch of label) {
    if (/[a-zA-Záéíóúñ]/i.test(ch)) {
      const key = ch.toLocaleLowerCase();
      if (!taken.has(key)) {
        taken.add(key);
        return key;
      }
    }
  }
  return undefined;
}

/** UC-42b: parte el label para subrayar su mnemónico (sólo para tests/utilidades). */
export function splitMnemonic(label: string, key?: string): [string, string, string] {
  if (!key) return [label, '', ''];
  const index = label.toLocaleLowerCase().indexOf(key);
  if (index < 0) return [label, '', ''];
  return [label.slice(0, index), label.slice(index, index + 1), label.slice(index + 1)];
}

/** UC-42b: marca el mnemónico con clase CSS (el texto queda en un solo nodo). */
function mnemonicSpan(text: string, key?: string) {
  if (!key) return text;
  const index = text.toLocaleLowerCase().indexOf(key);
  if (index < 0) return text;
  return (
    <>
      {text.slice(0, index)}
      <span className="mnemonic">{text.slice(index, index + 1)}</span>
      {text.slice(index + 1)}
    </>
  );
}

/**
 * UC-42a: barra de menú estilo escritorio. Invoca los mismos comandos que
 * la paleta (una sola fuente). Navegación: clic o flechas entre menús,
 * ↑/↓ dentro del menú, Enter ejecuta, Esc cierra y devuelve el foco.
 */
export function MenuBar({ menus, commands, brand, rightSlot }: MenuBarProps) {
  const { t } = useI18n();
  const [openId, setOpenId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef(new Map<string, HTMLButtonElement>());
  const itemRefs = useRef(new Map<string, HTMLButtonElement>());

  function commandFor(id?: string): Command | undefined {
    return id ? commands.find((command) => command.id === id) : undefined;
  }

  function close(restoreFocus = false) {
    setOpenId(null);
    if (restoreFocus && openId) {
      buttonRefs.current.get(openId)?.focus();
    }
  }

  // Cerrar al perder el foco de la barra/clic afuera.
  useEffect(() => {
    if (!openId) return;
    function onPointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpenId(null);
      }
    }
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [openId]);

  function focusItem(menuId: string, index: number) {
    const menu = menus.find((entry) => entry.id === menuId);
    if (!menu) return;
    const items = menu.entries.filter((entry) => !entry.separator);
    if (items.length === 0) return;
    const wrapped = ((index % items.length) + items.length) % items.length;
    const target = items[wrapped];
    if (target?.commandId) itemRefs.current.get(`${menuId}:${target.commandId}`)?.focus();
  }

  function onMenuKeyDown(event: React.KeyboardEvent, menu: MenuDefinition) {
    const items = menu.entries.filter((entry) => !entry.separator);
    const current = items.findIndex(
      (entry) => entry.commandId && document.activeElement === itemRefs.current.get(`${menu.id}:${entry.commandId}`),
    );
    switch (event.key) {
      case 'Escape':
        event.preventDefault();
        close(true);
        break;
      case 'ArrowDown':
        event.preventDefault();
        focusItem(menu.id, current < 0 ? 0 : current + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        focusItem(menu.id, current <= 0 ? items.length - 1 : current - 1);
        break;
      case 'ArrowRight':
      case 'ArrowLeft': {
        event.preventDefault();
        const menuIndex = menus.findIndex((entry) => entry.id === menu.id);
        const delta = event.key === 'ArrowRight' ? 1 : -1;
        const next = menus[(menuIndex + delta + menus.length) % menus.length];
        if (next) {
          setOpenId(next.id);
          buttonRefs.current.get(next.id)?.focus();
        }
        break;
      }
      case 'Enter':
      case ' ': {
        event.preventDefault();
        const target = items[current < 0 ? 0 : current];
        const command = commandFor(target?.commandId);
        if (command) {
          command.run();
          close();
        }
        break;
      }
      default:
        break;
    }
  }

  // UC-42b: mnemónicos únicos por menú (menús entre sí y ítems dentro de cada uno).
  const menuMnemonics = new Map<string, string>();
  {
    const taken = new Set<string>();
    for (const menu of menus) {
      const key = mnemonicFor(t(menu.labelKey), taken);
      if (key) menuMnemonics.set(menu.id, key);
    }
  }

  function itemMnemonic(_menu: MenuDefinition, entry: MenuEntry, taken: Set<string>): string | undefined {
    const label = entry.commandId ? commandFor(entry.commandId)?.label ?? '' : '';
    return mnemonicFor(label, taken);
  }

  // Alt+letra global: abre el menú o ejecuta el ítem del menú abierto.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key.toLocaleLowerCase();
      if (openId) {
        const menu = menus.find((entry) => entry.id === openId);
        if (!menu) return;
        const taken = new Set<string>();
        for (const entry of menu.entries) {
          if (entry.separator) continue;
          const mnemonic = itemMnemonic(menu, entry, taken);
          if (mnemonic === key) {
            event.preventDefault();
            const command = commandFor(entry.commandId);
            setOpenId(null);
            command?.run();
            return;
          }
        }
        return;
      }
      const target = menus.find((menu) => menuMnemonics.get(menu.id) === key);
      if (target) {
        event.preventDefault();
        setOpenId(target.id);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
    // menus/commands cambian por render; el handler lee los actuales del cierre.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId, menus, commands]);

  return (
    <div className="menu-bar" role="menubar" aria-label={t('MenuBarLabel')} ref={rootRef}>
      {brand && <div className="menu-brand">{brand}</div>}
      {menus.map((menu) => (
        <div key={menu.id} className="menu-root">
          <button
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={openId === menu.id}
            className="menu-bar-button"
            accessKey={menuMnemonics.get(menu.id)}
            ref={(el) => {
              if (el) buttonRefs.current.set(menu.id, el);
              else buttonRefs.current.delete(menu.id);
            }}
            onClick={() => setOpenId((current) => (current === menu.id ? null : menu.id))}
            onPointerEnter={() => {
              if (openId && openId !== menu.id) setOpenId(menu.id);
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                setOpenId(menu.id);
                window.setTimeout(() => focusItem(menu.id, 0), 0);
              }
            }}
          >
            {mnemonicSpan(t(menu.labelKey), menuMnemonics.get(menu.id))}
          </button>
          {openId === menu.id && (
            <div
              className="menu-dropdown"
              role="menu"
              aria-label={t(menu.labelKey)}
              onKeyDown={(event) => onMenuKeyDown(event, menu)}
            >
              {(() => {
                const taken = new Set<string>();
                return menu.entries.map((entry, index) => {
                  if (entry.separator) {
                    return <div key={`sep-${index}`} className="menu-separator" role="separator" />;
                  }
                  const label = entry.commandId ? commandFor(entry.commandId)?.label ?? entry.commandId : '';
                  const mnemonic = itemMnemonic(menu, entry, taken);
                  return (
                    <button
                      key={entry.commandId}
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={entry.checked}
                      className="menu-item"
                      ref={(el) => {
                        if (el && entry.commandId) itemRefs.current.set(`${menu.id}:${entry.commandId}`, el);
                      }}
                      onClick={() => {
                        const command = commandFor(entry.commandId);
                        setOpenId(null);
                        command?.run();
                      }}
                    >
                      <span className="menu-item-check" aria-hidden="true">{entry.checked ? '✓' : ''}</span>
                      <span className="menu-item-label">
                        {mnemonicSpan(label, mnemonic)}
                      </span>
                      {entry.shortcut && <span className="menu-item-shortcut">{entry.shortcut}</span>}
                    </button>
                  );
                });
              })()}
            </div>
          )}
        </div>
      ))}
      {rightSlot && <div className="menu-tools">{rightSlot}</div>}
    </div>
  );
}
