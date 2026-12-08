# UC-39a — Barra de tareas superior con accesos toggle (paso 16)

- **ID:** UC-39a
- **Issue:** [#87](https://github.com/DamianGuidone/RewindDB/issues/87) · Cola #83 · Plan `docs/PLAN_LAYOUT_ESCRITORIO.md`
- **Rama:** `feat/taskbar-toggles` (desde `main`; Etapa 41)
- **Estado:** Implementado el 2026-12-08 · Barra con toggles persistente verificada

## Objetivo

Una **barra de tareas superior** (debajo de la cabecera) con accesos rápidos a cada panel: un clic muestra/oculta el panel, varios clics no pierden nada —al volver a mostrarlo, el panel recupera **exactamente** el estado en que estaba (zona, tamaño, pin, apertura), porque ese estado vive en el layout persistido, no en el montaje del componente.

## Diseño detallado

- `LayoutState` v1 suma `taskBar?: string[]` (ids de accesos visibles, en orden). Defaults seguros: si falta o es inválido se usa la lista por defecto (`files, sources, plan, snippets, connection, execution, trial, history` + comandos `palette`, `manual`).
- Componente `TaskBar` (`components/TaskBar.tsx`): franja `.task-bar` con botones icono+etiqueta por acceso; `aria-pressed` según visibilidad del panel; comandos ejecutan su acción (`palette` abre la paleta, `manual` abre el manual) sin toggle.
- Cableado en `App`: cada panel se muestra/oculta según su estado actual —
  - `plan`: `layout.panels.plan.open` (ya persistido);
  - paneles laterales (`files/sources/snippets/connection/history`): el activo es `sideView` con `sidebarOpen`; el toggle abre/cierra la barra lateral en esa vista (o la cierra si ya estaba activa);
  - `execution`/`trial`: `bottomOpen` + `bottomTab` (el toggle alterna el panel inferior).
- Persistencia: la lista de accesos se guarda en el layout v1 junto con el resto; al recargar, barra y paneles vuelven como estaban.
- **Fuera de alcance (paso 17, UC-39b):** personalizar la barra (agregar/quitar/reordenar accesos) y presets.

## Criterios de aceptación

- [x] La barra superior muestra accesos a paneles y comandos; cada uno muestra/oculta su panel y marca el activo.
- [x] Ocultar y volver a mostrar un panel lo restaura tal cual (zona, tamaño, pin, apertura), incluso tras recargar la página.
- [x] La lista de accesos persiste en `rewinddb.layout.v1` con defaults seguros ante datos inválidos.
- [x] `npm test` **100/100** y build en verde; textos nuevos desde `.resx` (464 claves).
