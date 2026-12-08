# UC-26 — Orígenes remotos completo

- **ID:** UC-26
- **Issue:** [#48](https://github.com/DamianGuidone/RewindDB/issues/48)
- **Rama:** `feat/origenes-completo` (desde `main`; Paso 9 directo — UC-24/consola queda pendiente antes de UC-28)
- **Estado:** Implementado el 2026-12-07 · Explorador, preview y presets verificados

## 0. Evaluación arquitectónica y criterio técnico

Sólo presentación en la SPA, sobre piezas existentes: el `FolderTree` compartido (UC-20) para elegir la carpeta de salida, los cambios ya devueltos por `POST /api/sources/changes` (nombre, tipo y contenido) para previsualizar sin llamadas nuevas, y `localStorage` para presets de opciones por origen (mismo patrón que workspace/preferencias). Sin cambios de API.

## Objetivo

1. **Carpeta de salida explorable**: botón *Explorar* junto al campo de salida (árbol permitido, como en el Plan).
2. **Preview antes de materializar**: al elegir un conjunto, ver sus archivos con tipo y contenido desplegable antes de escribir nada.
3. **Presets por origen**: guardar las opciones del origen actual y reencontrarlas al volver a ese origen.

## Hallazgos

| Hoy | Problema |
| --- | --- |
| Salida se escribe a mano | Hay que conocer la ruta canónica permitida |
| Materializar sin ver el contenido | El conjunto se elige por nombre; el `.sql` se descubre después en disco |
| Opciones se reescriben cada vez | Cambiar de origen pierde lo tipeado |

## Flujo principal

1. *Buscar cambios* → elegir un conjunto → **Vista previa**: lista de archivos (ruta + tipo) con contenido desplegable.
2. *Explorar* en la salida → clic en carpeta → queda fijada como destino.
3. *Guardar preset* guarda las opciones visibles del origen actual; al volver a ese origen, se restauran solas.

## Diseño detallado

- `FolderTree` junto a *WebOutputFolder* (sólo carpetas); al elegir, cierra el explorador.
- Bloque de preview bajo el fieldset de conjuntos cuando hay `changeId`: `details` por archivo con `<pre>` de contenido (recortado a 4000 caracteres con nota si excede).
- Presets: `localStorage['rewinddb.sourceOptions.<sourceId>']` = opciones visibles serializadas; al cambiar de origen se carga el preset de ese origen (o `{}`); botón *Guardar preset* + aviso `SrcPresetSaved`. La carga inicial usa el preset del primer origen.

## Criterios de aceptación

- [x] La salida se puede elegir desde el árbol permitido.
- [x] Al elegir un conjunto se ve su preview (archivos, tipo y contenido) antes de materializar.
- [x] Guardar preset y cambiar de origen restaura las opciones al volver.
- [x] `npm test` **60/60** y builds en verde; sin cambios de API; 357 claves `.resx`.
