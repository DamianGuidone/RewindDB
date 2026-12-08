# UC-38 — `DockPanel` base y Plan en zona derecha (pasos 14+15)

- **ID:** UC-38 (a+b, una rama, commits separados)
- **Issue:** [#85](https://github.com/DamianGuidone/RewindDB/issues/85) · Cola #83 · Plan `docs/PLAN_LAYOUT_ESCRITORIO.md`
- **Rama:** `feat/dockpanel-plan-derecha` (desde `main`; Etapas 39–40)
- **Estado:** Implementado el 2026-12-08 · `DockPanel` + Plan a la derecha verificados (tests + drag real vía CDP)

## Objetivo

Fundación del layout de escritorio (UC-38a) y su primer uso real (UC-38b): el panel **Plan** deja el `.work-panel` superior y pasa a la **zona derecha** como `DockPanel` anclado —colapsable a tira, auto-ocultable con *peek*, redimensionable— con el layout persistido entre sesiones.

## 0. Evaluación arquitectónica y criterio técnico

Hoy el shell tiene resize propio en dos sitios (`sidebarWidth`, `bottomHeight`) y el Plan un toggle con clave propia (`rewinddb.planOpen`). La fundación unifica: un `DockPanel` genérico (header, estados, resize, foco) + un estado de layout versionado (`rewinddb.layout.v1`) con defaults seguros; el contenido de cada panel nunca se remonta al cambiar de estado (sólo cambia visibilidad). Las zonas y el registro completo llegan en UC-40/41; acá la zona es fija `right` a propósito (alcance de la fase).

## Diseño detallado

### UC-38a — `DockPanel` + estado de layout

- `src/RewindDB.Web/src/layout/layoutState.ts`: tipos `DockZone` (`left|left-middle|center|right-middle|right|bottom-middle|bottom`), `DockPanelState { zone, open, pinned, width?, height? }`, `LayoutState { version: 1, panels: Record<string, DockPanelState> }`; `loadLayout`/`saveLayout` con fallback a defaults ante JSON inválido o versión distinta; claves `rewinddb.layout.v1`, migración de `rewinddb.planOpen` (0 → `plan.open=false`).
- `src/RewindDB.Web/src/components/DockPanel.tsx`:
  - props: `panelId`, `title`, `icon`, `zone`, `open`, `pinned`, `width`/`minWidth`/`maxWidth`, `badge?`, `onOpenChange`, `onPinnedChange`, `onWidthChange`, `headerExtra?`, children.
  - estados: **abierto** (header + contenido + `ResizeHandle` en el borde interior), **colapsado** (tira vertical con el ícono, botón para desplegar), **auto-oculto** (no fijado y cerrado: se asoma al pasar el mouse/foco sobre la tira = `peek`, y se retrae al salir/perder foco).
  - doble clic en el borde restaura el ancho por defecto; `aria-expanded` en el toggle y etiqueta accesible en la tira.
- `ResizeHandle`: se suma soporte de borde derecho (el `vertical` actual asume panel izquierdo: arrastrar a la derecha agranda; para la derecha hay que invertir). Se agrega prop `invert` aditiva.

### UC-38b — Plan en la zona derecha

- `App`: el `.work-panel` superior se reemplaza por `DockPanel panelId="plan" zone="right"` a la derecha de `.main-view` (columna flex), con `ResizeHandle` entre editor y panel; el contenido (`PlanPanel`) no cambia.
- `focusPanel('plan')` abre el panel y lo despliega (sin `scrollIntoView`, ya no vive arriba); el botón de actividad refleja `open`; `planPanelOpen`/`rewinddb.planOpen` se retiran en favor del layout v1.
- `keydown`/`focusPanel` y tests existentes se adaptan (helper `showSideView('Plan')` sigue abriendo vía actividad).

## Criterios de aceptación

- [x] `DockPanel` reutilizable con header, badge, pin, colapso a tira, auto-ocultar con peek y resize por mouse/teclado, testeado en aislamiento.
- [x] El Plan se ve en la derecha con ancho cómodo por defecto, se colapsa/auto-oculta/redimensiona, y todo persiste entre sesiones (`rewinddb.layout.v1`); la migración desde `rewinddb.planOpen` no pierde el «oculto» previo.
- [x] `focusPanel('plan')` y el botón de actividad muestran el panel; el resto del shell sigue funcionando.
- [x] `npm test` **95/95** y build en verde; textos nuevos desde `.resx` (462 claves); drag real con mouse vía CDP reordenó con el panel a la derecha.
