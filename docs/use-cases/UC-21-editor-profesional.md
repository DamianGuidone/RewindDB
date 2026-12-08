# UC-21 — Editor profesional

- **ID:** UC-21
- **Issue:** [#43](https://github.com/DamianGuidone/RewindDB/issues/43)
- **Rama:** `feat/editor-profesional` (desde `main`; Etapa 22 del plan de completitud)
- **Estado:** Implementado el 2026-12-07 · Formato, guardar-como, cambios externos y completado verificados

## 0. Evaluación arquitectónica y criterio técnico

Sólo SPA: formateo propio y acotado en TypeScript (sin dependencias nuevas ni CDN), completado nativo de Monaco (proveedor propio sobre el dialecto ya registrado) y detección de cambios externos por polling/foco contra el `GET /api/scripts/content` existente. Las preferencias de fuente/ajuste/minimapa ya se hicieron en UC-17 —esta UC no las repite— y guardar-como reusa el `PUT` que UC-19 volvió creador de archivos.

## Objetivo

1. **Formatear SQL** con un botón (y sin tocar strings ni comentarios).
2. **Guardar como…**: copiar el contenido actual a un `.sql` nuevo de la carpeta de scripts, sin sobrescribir existentes (verificado contra el browse de la carpeta).
3. **Cambios externos**: si el archivo abierto cambió en disco, recargarlo si no hay edición local, o avisar con *Recargar desde disco / Mantener mi versión* si hay borrador.
4. **Completado útil**: keywords del motor + snippets (`SELECT…FROM`, `INSERT`, `UPDATE`, `DELETE`, `CREATE TABLE`) en el editor real.

## Hallazgos

| Hoy | Problema |
| --- | --- |
| Sin formateo | SQL pegado/desordenado queda así |
| Sólo “Guardar” sobre el mismo path | Duplicar un script exige salir del editor |
| Edición externa invisible | Se pisa el trabajo de otro proceso/herramienta sin aviso |
| Sin provider de completado | Sólo resaltado por keywords |

## Flujo principal

1. **Formatear**: aplica formato al buffer actual (script o borrador) y marca dirty si correspondía a un archivo.
2. **Guardar como…**: fila con el nombre; valida que no exista en la carpeta (browse), guarda vía PUT y abre el archivo nuevo en su tab.
3. **Cambio externo** (chequeo al enfocar la ventana y cada 30 s con documento abierto): limpio → recarga solo; con borrador → banner con *Recargar desde disco* o *Mantener mi versión*.
4. **Completar** en Monaco: al escribir, keywords del motor y snippets con tabstops.

## Diseño detallado

- `src/utils/formatSql.ts`: protege strings (`''`), comentarios de línea y bloque; en el resto: keywords en mayúsculas (incl. multiword), salto de línea antes de `FROM/WHERE/GROUP BY/ORDER BY/HAVING/LIMIT/JOIN…/VALUES/SET`, newline tras `;`, espacios colapsados. Puro y testeable.
- `App`: `handleScriptChange` compartido (onChange + formato); fila *Guardar como* en el shell del editor; chequeo externo con `loadedContentRef` + estado `externalContent`.
- `monacoSetup`: `currentKeywords` actualizable por `registerSql` y `registerCompletionItemProvider('sql', …)` registrado una sola vez, con snippets `InsertAsSnippet`.

## Criterios de aceptación

- [x] Formatear ordena el SQL sin alterar strings/comentarios y marca dirty en archivos.
- [x] Guardar como crea el `.sql` (sin pisar existentes) y lo abre en su tab.
- [x] Un cambio externo con buffer limpio recarga solo; con borrador ofrece recargar o mantener.
- [x] El completado ofrece keywords del motor y los 5 snippets (provider registrado; tests jsdom verdes con fallback).
- [x] `npm test` **53/53**, builds y CI en verde; textos nuevos desde `.resx` (338 claves).
