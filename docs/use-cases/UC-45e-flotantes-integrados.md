# UC-45e — Flotantes integrados, presets sobre v2 y pulido de foco/a11y

- **ID:** UC-45e
- **Issue:** [#130](https://github.com/DamianGuidone/RewindDB/issues/130) · Plan `docs/PLAN_DOCKING_VS.md`
- **Rama:** `feat/uc45e-flotantes-integrados` (desde `main`; Etapa 57)
- **Estado:** Implementado el 2026-12-09 · Doble clic de anclaje verificado en navegador real

## Objetivo

Cerrar UC-45: que las ventanas flotantes se comporten como las de VS (anclar por doble clic y por menú, sin perderse fuera del área), que los presets/restablecer operen limpios sobre v2, y que el árbol sea navegable por teclado con foco visible.

## Diseño detallado

- **Anclar flotante**: op pura `withDockTabDocked(v2, tabId)` en `dockModel.ts` (cierra la pestaña de su sublayout y la abre seleccionada en su grupo por defecto; el editor no se ve afectado). Dos vías de usuario, ambas en `DockView`:
  - **Doble clic** sobre el header de la ventana flotante (delegación en la raíz del área dock: el target cae dentro de `.flexlayout__float_window` y su `tabset_header`/drag-handle; el id de pestaña sale del `flexlayout-tab-{id}` contenedor).
  - **Menú contextual** de una pestaña flotante: primer ítem **«Anclar panel»** (`DockDock`, ya existente), visible sólo si la pestaña está en un sublayout flotante (App pasa el set derivado de `dockFloatingTabIds(model)`).
- **Flotantes contenidos**: `constrainFloatPanels` en el `Layout` — las ventanas no se pierden fuera del área de trabajo.
- **Presets/restablecer sobre v2** (ya cableados en UC-45c; acá se verifican y se fijan con tests): aplicar un preset o restablecer produce un árbol sin `subLayouts` ni `borders` residuales, con la barra de tareas preservada en presets y restaurada en reset.
- **Foco/a11y**:
  - CSS: outlines `:focus-visible` para tabs, botones de tabset/border y splitters del motor (el theme oscuro no los garantiza visibles).
  - Menú contextual: foco al primer ítem al abrir (navegable con flechas nativo del botón enfocado + `Esc` ya existente).
  - Al cerrar una pestaña desde el menú, el foco vuelve a la pestaña seleccionada siguiente del árbol (o al editor si no hay).
- Fuera de alcance: UC-46 (sin cabecera) y UC-44b (Tauri postergado) van después.

## Criterios de aceptación

- [x] Doble clic en el header de una flotante la ancla en su grupo por defecto (persiste; `subLayouts` sin esa pestaña): verificado en navegador real flotando Ejecución y anclándola con doble clic en su drag-handle.
- [x] El menú contextual de una pestaña flotante ofrece «Anclar panel» como primer ítem (con foco) y funciona (test de `DockView` con Layout falso + op pura testeada; la vía quedó cubierta también en vivo por el doble clic).
- [x] Aplicar cada preset y restablecer deja el árbol limpio (sin flotantes/borders viejos; `presetDockLayoutV2`/`defaultDockLayoutV2` no generan `subLayouts` ni `borders`, tests) y la barra de tareas según corresponda.
- [x] Foco visible en tabs/splitters/botones del árbol (CSS `:focus-visible`) y retorno de foco a la pestaña seleccionada al cerrar desde el menú.
- [x] `npm test` **143/143** y build en verde; capturas en `uc45e-flotantes/`.
