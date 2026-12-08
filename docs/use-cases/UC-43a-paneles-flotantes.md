# UC-43a — Paneles flotantes internos: desanclar, mover y redimensionar (paso 24)

- **ID:** UC-43a
- **Issue:** [#103](https://github.com/DamianGuidone/RewindDB/issues/103) · Cola #83 · Plan `docs/PLAN_LAYOUT_ESCRITORIO.md`
- **Rama:** `feat/paneles-flotantes` (desde `main`; Etapa 49)
- **Estado:** Implementado el 2026-12-08 · Flotante verificado visualmente

## Objetivo

Que **cualquier `DockPanel` abierto** pueda desanclarse como **ventana interna flotante** (no ventana del sistema operativo todavía, eso es UC-44): se mueve arrastrando el título, se redimensiona desde la esquina y vuelve a su zona/tamaño dockeado al re-anclar. El contenido **no se remonta**: el mismo `DockPanel` cambia de modo visual.

## Diseño detallado

- **Estado:** `DockPanelState.floating?: FloatingRect` (`{x, y, width, height}`) en el layout v1 —campo aditivo opcional, misma clave— con validación al parsear (rect inválido → se descarta el campo, el panel sigue válido). Los presets de UC-41b no definen `floating`: aplicarlos ancla todo.
- **`DockPanel`:** props `floating` + `onFloatingChange(rect | null)`.
  - Botón en el header (sólo si hay handler): **desanclar/anclar** con `aria-pressed`, íconos nuevos `float`/`dock` y claves `DockFloat`/`DockDock`. Al desanclar nace centrado con el ancho/alto efectivo actual (vertical: su ancho, alto 340; inferior: ancho 560, su alto), acotado al viewport.
  - Modo flotante: la raíz pasa a `position: fixed` con `left/top/width/height` del rectángulo, sombra y bordes completos (`.dock-floating`); no se renderizan los separadores de borde dockeados. La tira colapsada también flota en `(x, y)`.
  - **Mover:** el título arrastra la ventana por puntero (umbral 4px, acotado al viewport); durante el gesto el rectángulo vive en estado local y se persiste al soltar. Con el panel flotante no se inicia el arrastre de zona (UC-41a).
  - **Redimensionar:** handle en la esquina inferior derecha (`role="separator"`, etiqueta `DockResize`): arrastre por puntero con mínimos 260×180 y máximo el viewport; persiste al soltar.
- **`App`:** los 6 contenedores pasan su `floating` del layout y guardan con su `update*Dock({ floating })`. Al anclar (`null`) el panel reaparece en su slot/zona dockeada con su tamaño previo (el rectángulo flotante no sobrescribe `width`/`height`).
- Fuera de alcance (paso 25, UC-43b): foco y z-order entre flotantes, re-anclar con doble clic sobre el título.

## Criterios de aceptación

- [x] El botón del header desancla cualquier panel abierto como ventana flotante sobre la app; el botón ancla de nuevo y el panel vuelve a su zona/tamaño dockeado.
- [x] Arrastrar el título mueve la ventana y persiste la posición; la esquina redimensiona y persiste el tamaño.
- [x] El contenido conserva su estado al flotar/anclar (mismo montaje).
- [x] Layout sin el campo nuevo y presets cargan sin romper.
- [x] `npm test` y build en verde; textos nuevos desde `.resx` (511 claves); flotante verificado visualmente.
