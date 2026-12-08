# UC-43b — Foco/z-order de flotantes y re-anclar con doble clic (paso 25)

- **ID:** UC-43b
- **Issue:** [#105](https://github.com/DamianGuidone/RewindDB/issues/105) · Cola #83 · Plan `docs/PLAN_LAYOUT_ESCRITORIO.md`
- **Rama:** `feat/flotantes-foco-zorder` (desde `main`; Etapa 50)
- **Estado:** Implementado el 2026-12-08 · Z-order verificado visualmente

## Objetivo

Completar los paneles flotantes de UC-43a: cuando hay varias ventanas internas, **la que se toca pasa al frente** (foco/z-order persistido) y se puede **volver a anclar** con el botón del header **o con doble clic en el título**, sin remontar contenido ni perder el foco dentro del panel.

## Diseño detallado

- **Estado:** `LayoutState.floatingOrder: string[]` (paneles de más atrás a más adelante) en el layout v1 —campo aditivo— sanitizado al parsear (ids conocidos de panel, sin duplicados; layout de UC-43a sin el campo → orden vacío). Funciones puras: `bringFloatingToFront` (no-op si ya está al frente, misma referencia), `removeFromFloatingOrder` (al anclar), `withFloatingOrder`. Presets y restablecer dejan el orden vacío (anclan todo).
- **`DockPanel`:** props nuevas `zIndex?`, `floatingActive?` y `onBringToFront?`.
  - Con `floating`, la raíz (y la tira) aplican `zIndex` inline sobre la base 35 (35 + índice en el orden).
  - **Foco:** `pointerdown` (captura) o foco dentro de la ventana flotante invoca `onBringToFront`; la ventana activa suma `.dock-floating-active` (borde/encabezado de acento).
  - **Re-anclar con doble clic:** `onDoubleClick` del título cuando flota → `onFloatingChange(null)`; el `title` del título muestra la pista (`DockRedockHint`).
- **`App`:** `setPanelFloating(panelId, rect)` centraliza flotar (trae al frente) y anclar (quita del orden); `bringPanelToFront` y `floatingZIndex(panelId)` (35 + índice; sin entrada en el orden, base 35 —migración desde UC-43a—); `topFloatingId` para la marca activa. Los 6 contenedores reciben `zIndex`, `floatingActive` y `onBringToFront`. Como el elemento del panel es el mismo (sólo cambia el modo), al anclar el foco que estaba adentro se conserva.
- Fuera de alcance (paso 26, UC-44a): ventana del sistema operativo; es el gate de decisión nativo.

## Criterios de aceptación

- [x] Con dos flotantes, tocar/enfocar el de atrás lo trae al frente (z-index mayor y marca activa) y el orden persiste tras recargar el layout guardado.
- [x] Desanclar trae la ventana al frente; anclar la quita del orden.
- [x] Doble clic en el título de una ventana flotante la ancla en su zona dockeada, sin remontar contenido.
- [x] Layout sin `floatingOrder` (UC-43a) y presets cargan sin romper.
- [x] `npm test` y build en verde; textos nuevos desde `.resx` (512 claves); z-order verificado visualmente.
