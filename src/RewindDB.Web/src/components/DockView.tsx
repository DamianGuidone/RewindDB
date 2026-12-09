import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Actions, Layout, type BorderNode, type Model, type TabGroupNode, type TabNode, type TabSetNode } from 'flexlayout-react';
import 'flexlayout-react/style/dark.css';
import { dockTabById, type DockBorderLocation } from '../layout/dockModel';
import { useI18n } from '../i18n/I18nProvider';

export interface DockViewProps {
  model: Model;
  /** Contenido por id de pestaña lógica (registro DOCK_TABS). */
  contents: Record<string, ReactNode>;
  onModelChange: (model: Model) => void;
  /** UC-45d: ancla la pestaña como tira colapsable en un borde. */
  onMoveTabToBorder: (tabId: string, location: DockBorderLocation) => void;
  /** UC-45d: cierra la pestaña (sale del árbol a hiddenTabs). */
  onCloseTab: (tabId: string) => void;
}

const BORDER_ITEMS: Array<{ location: DockBorderLocation; labelKey: string }> = [
  { location: 'left', labelKey: 'DockToBorderLeft' },
  { location: 'right', labelKey: 'DockToBorderRight' },
  { location: 'top', labelKey: 'DockToBorderTop' },
  { location: 'bottom', labelKey: 'DockToBorderBottom' },
];

/**
 * UC-45c/d: superficie del árbol v2 (flexlayout). Cada pestaña se pinta como
 * `tabpanel` con su etiqueta localizada; el contenido lo aporta App por id,
 * así el estado de datos sigue viviendo en App y no en estos contenedores.
 * El menú contextual de pestaña suma lo que el drop al borde del motor no
 * garantiza en 0.11 (crear el border): anclar a un borde, flotar o cerrar.
 */
export function DockView({ model, contents, onModelChange, onMoveTabToBorder, onCloseTab }: DockViewProps) {
  const { t } = useI18n();
  const [menu, setMenu] = useState<{ x: number; y: number; tabId: string } | null>(null);

  useEffect(() => {
    if (!menu) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenu(null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menu]);

  function factory(node: TabNode): ReactNode {
    const tabId = node.getComponent() ?? '';
    const definition = dockTabById(tabId);
    const label = definition ? t(definition.labelKey) : tabId;
    return (
      <section
        role="tabpanel"
        id={`panel-${tabId}`}
        aria-label={label}
        className={tabId === 'editor' ? 'dock-tab-panel dock-tab-panel-editor' : 'dock-tab-panel'}
      >
        {contents[tabId]}
      </section>
    );
  }

  const handleContextMenu = useCallback((
    node: TabNode | TabSetNode | BorderNode | TabGroupNode,
    event: React.MouseEvent,
  ): boolean => {
    if (node.getType() !== 'tab') return true;
    const tabId = (node as TabNode).getComponent() ?? '';
    if (!tabId || tabId === 'editor') return true;
    event.preventDefault();
    setMenu({ x: event.clientX, y: event.clientY, tabId });
    return false;
  }, []);

  function floatTab(tabId: string) {
    model.doAction(Actions.popoutTab(tabId, 'float'));
    setMenu(null);
  }

  return (
    <div className="dock-area">
      <Layout
        model={model}
        factory={factory}
        onModelChange={onModelChange}
        onContextMenu={handleContextMenu}
      />
      {menu && (
        <>
          <div className="dock-tab-menu-backdrop" onClick={() => setMenu(null)} />
          <div className="dock-tab-menu" style={{ left: menu.x, top: menu.y }} role="menu">
            {BORDER_ITEMS.map((item) => (
              <button
                key={item.location}
                type="button"
                role="menuitem"
                onClick={() => {
                  onMoveTabToBorder(menu.tabId, item.location);
                  setMenu(null);
                }}
              >
                {t(item.labelKey)}
              </button>
            ))}
            <button
              type="button"
              role="menuitem"
              onClick={() => floatTab(menu.tabId)}
            >
              {t('DockFloat')}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onCloseTab(menu.tabId);
                setMenu(null);
              }}
            >
              {t('DockTabClose')}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
