# UC-40a — Migrar laterales e inferior a `DockPanel` persistido (paso 18)

- **ID:** UC-40a
- **Issue:** [#91](https://github.com/DamianGuidone/RewindDB/issues/91) · Cola #83 · Plan `docs/PLAN_LAYOUT_ESCRITORIO.md`
- **Rama:** `feat/dock-migracion-izq-abajo` (desde `main`; Etapa 43)
- **Estado:** Implementado el 2026-12-08 · Laterales e inferior en el layout persistido

## Objetivo

Que **todos** los paneles del shell vivan del mismo registro y del mismo estado persistido: la barra lateral izquierda (Archivos, Orígenes, Snippets, Conexión, Historial) y el panel inferior (Ejecución/Consola) dejan de ser estado suelto (`sidebarOpen`, `sidebarWidth`, `bottomOpen`, `bottomHeight`) y pasan al layout v1 como `DockPanel`s —apertura, pin, tamaño y vista activa persisten y se restauran tal cual—.

## Diseño detallado

- **`DockPanel` suma altura:** props `height/defaultHeight/minHeight/maxHeight/onHeightChange`; en zonas inferiores (`bottom`, `bottom-middle`) aplica `style.height` y un `ResizeHandle` horizontal en el borde superior (invertido: arrastrar hacia arriba agranda), con doble clic para restablecer.
- **Registro único de paneles** (`state/appState.ts`): cada panel declara `zone` por defecto (`left` para explorador, `right` para Plan, `bottom` para Ejecución/Consola) y tamaño por defecto; la barra de actividad, la barra de tareas y el docking futuro leen de ahí.
- **Defaults del layout v1:** `left` (280px, abierta, fijada, vista `files`), `bottom` (220px, abierta, fijada, tab `execution`), `plan` (derecha, 460px). `sidebar`/`bottom` se migran desde las claves viejas si existen (`rewinddb.sidebarWidth` etc. no: se siembran sólo la primera vez desde defaults actuales —280/220—; el estado previo no persistía ancho, así que no hay migración que perder).
- **`App`:** se eliminan `sidebarOpen/sidebarWidth/bottomOpen/bottomHeight`; `focusPanel`/`togglePanel` operan sobre el layout; la barra de actividad marca activo según el registro; el explorador izquierdo renderiza un `DockPanel` por vista activa (contenido sin remontar al cambiar de pestaña: los paneles siguen montados con `hidden`, como hoy) y el inferior renderiza las dos tabs dentro de un `DockPanel` de zona `bottom`.
- Sin cambios de API ni de comportamiento visible salvo la persistencia de tamaños/apertura.

## Criterios de aceptación

- [x] Izquierda e inferior son `DockPanel`s del layout v1: apertura, pin, ancho/alto y vista/tab activos persisten entre sesiones.
- [x] El Plan (derecha) y la barra de tareas siguen funcionando igual (toggles, personalización).
- [x] No quedan estados sueltos de apertura/tamaño fuera del layout.
- [x] `npm test` **102/102** y build en verde; sin textos nuevos (se reutilizan las claves existentes).
