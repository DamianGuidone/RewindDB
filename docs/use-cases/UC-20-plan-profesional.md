# UC-20 — Panel Plan profesional

- **ID:** UC-20
- **Issue:** [#42](https://github.com/DamianGuidone/RewindDB/issues/42)
- **Rama:** `feat/plan-profesional` (desde `main`; Etapa 21 del plan de completitud)
- **Estado:** Implementado el 2026-12-07 · Exploradores, selección masiva, stats y refresco verificados

## 0. Evaluación arquitectónica y criterio técnico

Sólo presentación y estado en la SPA: el árbol de carpetas se extrae a un componente compartido (`FolderTree`, desde la lógica de UC-10/19) reusado por *Archivos locales* y *Plan*, y el refresco post-guardado usa el `POST /api/plans` existente con una acción de reducer nueva (`planRefreshed`) que reemplaza el plan sin tocar la selección del editor. Sin cambios de API.

## Objetivo

1. Elegir **Carpeta de scripts** y **Carpeta de rollbacks** navegando el árbol permitido, sin escribir rutas.
2. Selección masiva: **Seleccionar todo / Ninguno / Invertir**.
3. **Estadísticas** del plan: total, seleccionados, con rollback, sin rollback.
4. **Refrescar** el plan tras guardar un script (automático y manual) conservando la selección de scripts y del editor.

## Hallazgos

| Hoy | Problema |
| --- | --- |
| Carpetas de texto libre | Hay que conocer/escribir la ruta canónica permitida |
| Sólo tildado individual | Con 50 scripts es tedioso e impreciso |
| El plan no muestra totales | No se sabe cuántos quedan fuera o sin rollback |
| Tras guardar, el plan queda viejo | El orden/contenido puede haber cambiado y no se entera |

## Flujo principal

1. **Explorar** junto a cada carpeta despliega el árbol; clic en una carpeta la fija y cierra el explorador.
2. **Calcular plan** como hoy; debajo, la línea de estadísticas y los botones de selección masiva (sólo con plan cargado).
3. **Actualizar** recalcula con la selección vigente.
4. Al **guardar** un script/rollback con plan cargado, el plan se recalcula solo y el editor sigue en el mismo documento.

## Diseño detallado

- `components/FolderTree.tsx`: raíces + hijos lazy (dirs y, si se pasa `onOpenFile`, archivos `.sql`), desde `GET /api/scripts/browse`; props `selectedFolder`, `onSelectFolder`, `onOpenFile?`. `LocalFolderPanel` lo consume con archivos; `PlanPanel` sólo carpetas.
- `PlanPanel`: botones *Explorar* por carpeta (uno abierto por vez), botones de selección masiva vía nuevo prop `onSelectPaths(paths)`, línea de estadísticas con conteos del plan, botón **Actualizar**.
- `appState`: acción `planRefreshed` (reemplaza `plan` sin tocar `selectedScript`/`scriptPath`/contenido).
- `App.saveScript`/`saveRollback`: tras guardar OK, si hay plan cargado se recalcula (`dryRun`, selección vigente) y se despacha `planRefreshed`; si falla el recálculo, el guardado ya hecho no se reporta como error.

## Criterios de aceptación

- [x] Ambas carpetas se pueden elegir desde el árbol permitido.
- [x] Todo/Ninguno/Invertir ajustan la selección y se refleja en la tabla y en la barra de estado.
- [x] Las estadísticas coinciden con la tabla (total/seleccionados/con/sin rollback).
- [x] Tras guardar, el plan se refresca y el editor conserva el documento y su contenido guardado (sin dirty).
- [x] `npm test` **47/47**, builds y CI en verde; hallazgo corregido: la selección efectiva (`selectedPaths`) manda sobre el plan viejo en checkboxes, Sí/No, estadísticas e invertir.
