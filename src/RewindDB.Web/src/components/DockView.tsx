import type { ReactNode } from 'react';
import { Layout, type Model, type TabNode } from 'flexlayout-react';
import 'flexlayout-react/style/dark.css';
import { dockTabById } from '../layout/dockModel';
import { useI18n } from '../i18n/I18nProvider';

export interface DockViewProps {
  model: Model;
  /** Contenido por id de pestaña lógica (registro DOCK_TABS). */
  contents: Record<string, ReactNode>;
  onModelChange: (model: Model) => void;
}

/**
 * UC-45c: superficie del árbol v2 (flexlayout). Cada pestaña se pinta como
 * `tabpanel` con su etiqueta localizada; el contenido lo aporta App por id,
 * así el estado de datos sigue viviendo en App y no en estos contenedores.
 */
export function DockView({ model, contents, onModelChange }: DockViewProps) {
  const { t } = useI18n();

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

  return (
    <div className="dock-area">
      <Layout model={model} factory={factory} onModelChange={onModelChange} />
    </div>
  );
}
