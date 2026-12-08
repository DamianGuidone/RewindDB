import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import type { Command } from './CommandPalette';

export interface MenuEntry {
  commandId?: string;
  separator?: boolean;
}

export interface MenuDefinition {
  id: string;
  labelKey: string;
  entries: MenuEntry[];
}

export interface MenuBarProps {
  menus: MenuDefinition[];
  commands: Command[];
}

/**
 * UC-42a: barra de menú estilo escritorio. Invoca los mismos comandos que
 * la paleta (una sola fuente). Navegación: clic o flechas entre menús,
 * ↑/↓ dentro del menú, Enter ejecuta, Esc cierra y devuelve el foco.
 */
export function MenuBar({ menus, commands }: MenuBarProps) {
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

  return (
    <div className="menu-bar" role="menubar" aria-label={t('MenuBarLabel')} ref={rootRef}>
      {menus.map((menu) => (
        <div key={menu.id} className="menu-root">
          <button
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={openId === menu.id}
            className="menu-bar-button"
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
            {t(menu.labelKey)}
          </button>
          {openId === menu.id && (
            <div
              className="menu-dropdown"
              role="menu"
              aria-label={t(menu.labelKey)}
              onKeyDown={(event) => onMenuKeyDown(event, menu)}
            >
              {menu.entries.map((entry, index) =>
                entry.separator ? (
                  <div key={`sep-${index}`} className="menu-separator" role="separator" />
                ) : (
                  <button
                    key={entry.commandId}
                    type="button"
                    role="menuitem"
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
                    {entry.commandId ? commandFor(entry.commandId)?.label ?? entry.commandId : ''}
                  </button>
                ),
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
