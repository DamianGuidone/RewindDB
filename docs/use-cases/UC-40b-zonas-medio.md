# UC-40b — Zonas medio operativas (paso 19)

- **ID:** UC-40b
- **Issue:** [#93](https://github.com/DamianGuidone/RewindDB/issues/93) · Cola #83 · Plan `docs/PLAN_LAYOUT_ESCRITORIO.md`
- **Rama:** `feat/dock-zonas-medio` (desde `main`; Etapa 44)
- **Estado:** Implementado el 2026-12-08 · Siete zonas operativas y persistidas

## Objetivo

Completar las **siete zonas** pedidas: además de izquierda, medio (editor), derecha y abajo ya operativas, nacen como `DockPanel`s persistidos:

- **`left-middle`** — columna secundaria junto al explorador: detalle del script abierto (ruta, motor, estado de guardado/rollback).
- **`right-middle`** — columna junto al editor: Preview de impacto + sugerencia IA (hoy viven en la tab Ejecución del inferior).
- **`bottom-middle`** — franja sobre Ejecución: Consola de pruebas con grillas (hoy es tab del inferior).

Las tres **nacen cerradas** (el editor conserva su área útil por defecto) y se abren/cierran desde la barra de tareas o el menú Ver (UC-42b); su estado (apertura, pin, tamaño) persiste igual que el resto.

## Diseño detallado

- **Defaults del layout v1:** `left-middle` (300px, cerrada), `right-middle` (340px, cerrada), `bottom-middle` (220px, cerrada).
- **`main-columns`** pasa a: [left] [left-middle] [main-center] [right-middle] [right], cada columna un `DockPanel` (vertical) o la tira cuando está cerrada. `main-center` sigue siendo flex column: editor arriba, `bottom` (Ejecución) abajo, y `bottom-middle` (Consola) **encima** del inferior dentro del centro.
- **Contenido:**
  - `left-middle`: detalle del documento abierto (ruta, guardado, rollback asociado) en lenguaje llano.
  - `right-middle`: `PreviewPanel` + `AiPanel` (movidos desde la tab Ejecución; la tab sigue mostrando `ExecutionPanel` + últimos resultados).
  - `bottom-middle`: `TrialPanel` (movido desde la tab Consola; la tab Consola del inferior desaparece y la barra de tareas «Consola» abre esta zona).
- **`focusPanel`/`togglePanel`** entienden las tres zonas nuevas; la actividad «trial» abre `bottom-middle`; «execution» abre `bottom`.
- Sin cambios de API. Textos nuevos desde `.resx`.

## Criterios de aceptación

- [x] Las tres zonas medio existen como `DockPanel`s persistidos y nacen cerradas sin achicar el editor.
- [x] Se abren/cierran desde la barra de tareas y su estado (apertura, pin, tamaño) persiste entre sesiones.
- [x] Preview/IA viven en `right-middle`, la Consola en `bottom-middle` y el detalle en `left-middle`; Ejecución conserva aplicar/rollback/undo y resultados.
- [x] `npm test` **103/103** y build en verde; textos nuevos desde `.resx` (482 claves); layout verificado visualmente.
