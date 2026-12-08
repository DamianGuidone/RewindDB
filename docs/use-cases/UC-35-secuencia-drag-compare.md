# UC-35 — Panel de secuencia con drag & drop y comparación original vs rollback

- **ID:** UC-35
- **Issue:** [#76](https://github.com/DamianGuidone/RewindDB/issues/76)
- **Rama:** `feat/secuencia-drag-compare` (desde `main`; Etapa 36)
- **Estado:** Implementado el 2026-12-08 · Secuencia con drag & drop y comparación dividida verificados

## Objetivo (pedido del usuario)

El poder de la herramienta es el circuito completo —**comparar → ordenar → ejecutar → si falla, revertir**—, no sólo ejecutar y mostrar resultados. Faltaban dos piezas que el prototipo resolvía mejor:

1. **Gestionar el listado cómodamente:** agrupar los scripts por carpeta y reordenarlos con **drag & drop** (recuperando la comodidad del prototipo PyQt), con el orden persistido y **respetado por la ejecución**.
2. **Comparar en la pantalla principal, con el editor dividido:** además de script↔rollback y script↔BD, poder ver **original en BD ↔ archivo de rollback** (detecta rollbacks desactualizados antes de aplicar).

## Diseño detallado

### Secuencia (backend)
- `BuildExecutionPlan.Execute` acepta `orderedPaths`: las rutas seleccionadas enviadas por el cliente definen la secuencia (las no listadas conservan el orden de árbol al final). Aditivo: sin el parámetro, comportamiento actual.
- `/api/plans`, `/api/apply` y `/api/preview` pasan `request.SelectedPaths` como orden. `/api/rollback` suma `SelectedPaths` opcional (aditivo) y ordena los rollbacks por esa secuencia antes de invertirlos.
- OpenAPI y `schema.d.ts` regenerados.

### Secuencia (frontend, Plan)
- La tabla se agrupa por **carpeta** (raíz o subcarpeta relativa a la carpeta de scripts), con encabezado de grupo; el orden visible es el manual persistido (`localStorage`, `rewinddb.planOrder`) o el del servidor.
- **Drag & drop** de filas (HTML5) + **botones Subir/Bajar** accesibles por fila; al soltar/subir/bajar se persiste el orden completo y la selección vigente se reenvía en ese orden a plan/preview/apply/rollback.
- El número de orden refleja la posición en el listado.

### Comparación en pantalla principal
- Cuarto modo de comparación en el editor: **Original vs rollback** —izquierda: definición vigente en la BD (se trae con «Comparar vs BD» si falta); derecha: contenido del `*_VOLVER.sql` **editable** (escribe en el borrador de rollback)—.
- El DiffEditor pasa a altura completa de editor (420px) para que la comparación sea la superficie principal, no un recuadro.
- Si no hay definición en BD todavía, el modo dispara la búsqueda automáticamente.

## Criterios de aceptación

- [x] El Plan agrupa por carpeta y permite reordenar con drag & drop o botones; el orden persiste entre sesiones y la ejecución (apply/preview/rollback) lo respeta —probado en backend y en la SPA—.
- [x] El editor ofrece el modo Original vs rollback con la BD a la izquierda y el rollback editable a la derecha, sin salir de la pantalla principal.
- [x] Los modos de comparación existentes (rollback, BD) y el resto de flujos siguen funcionando; tests existentes en verde.
- [x] `npm test` **82/82**, `dotnet test` **92+3**, builds OK, CI en verde; textos nuevos desde `.resx` (453 claves); captura del panel recapturada con la interfaz nueva.
