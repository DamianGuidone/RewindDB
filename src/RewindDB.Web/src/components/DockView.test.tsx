import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { Model } from 'flexlayout-react';
import { layoutV1ToDockV2 } from '../layout/dockModel';
import { defaultLayoutState } from '../layout/layoutState';
import { I18nProvider } from '../i18n/I18nProvider';
import { DockView } from './DockView';

// Layout falso mínimo: captura las props reales y abre el menú contextual
// simulando el clic derecho sobre la pestaña `history`.
vi.mock('flexlayout-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('flexlayout-react')>();
  const React = await import('react');

  function FakeLayout(props: {
    factory: (node: never) => React.ReactNode;
    onContextMenu?: (node: never, event: never) => boolean;
  }) {
    return React.createElement(
      'div',
      null,
      props.factory({ getComponent: () => 'history', getType: () => 'tab' } as never),
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: () => props.onContextMenu?.(
            { getComponent: () => 'history', getType: () => 'tab' } as never,
            {
              preventDefault: () => undefined,
              clientX: 10,
              clientY: 20,
            } as never,
          ),
        },
        'abrir-menu',
      ),
    );
  }

  return { ...actual, Layout: FakeLayout };
});

function renderDockView(floating: boolean) {
  const onDockTab = vi.fn();
  const onMoveTabToBorder = vi.fn();
  const onCloseTab = vi.fn();
  render(
    <I18nProvider>
      <DockView
        model={Model.fromJson(layoutV1ToDockV2(defaultLayoutState()).model)}
        contents={{ history: <p>Contenido historial</p> }}
        onModelChange={vi.fn()}
        onMoveTabToBorder={onMoveTabToBorder}
        onCloseTab={onCloseTab}
        floatingTabs={floating ? new Set(['history']) : new Set()}
        onDockTab={onDockTab}
      />
    </I18nProvider>,
  );
  return { onDockTab, onMoveTabToBorder, onCloseTab };
}

it('UC-45e: el menú de una pestaña flotante ofrece Anclar como primer ítem', async () => {
  const { onDockTab } = renderDockView(true);

  fireEvent.click(screen.getByRole('button', { name: 'abrir-menu' }));

  await screen.findByRole('menu');
  const items = screen.getAllByRole('menuitem');
  expect(items[0]).toHaveTextContent('Anclar panel');
  expect(document.activeElement).toBe(items[0]);
  expect(screen.queryByRole('menuitem', { name: 'Desanclar (flotante)' })).toBeNull();

  fireEvent.click(items[0]);
  expect(onDockTab).toHaveBeenCalledWith('history');
});

it('UC-45e: el menú de una pestaña anclada ofrece borde y flotar, no Anclar', async () => {
  const { onDockTab, onMoveTabToBorder } = renderDockView(false);

  fireEvent.click(screen.getByRole('button', { name: 'abrir-menu' }));

  expect(await screen.findByRole('menuitem', { name: 'Desanclar (flotante)' })).toBeInTheDocument();
  expect(screen.queryByRole('menuitem', { name: 'Anclar panel' })).toBeNull();

  fireEvent.click(screen.getByRole('menuitem', { name: 'Mover al borde izquierdo' }));
  expect(onMoveTabToBorder).toHaveBeenCalledWith('history', 'left');
  expect(onDockTab).not.toHaveBeenCalled();
});
