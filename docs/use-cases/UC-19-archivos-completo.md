# UC-19 — Archivos locales completo

- **ID:** UC-19
- **Issue:** [#41](https://github.com/DamianGuidone/RewindDB/issues/41)
- **Rama:** `feat/archivos-completo` (desde `main`; Etapa 20 del plan de completitud)
- **Estado:** Implementado el 2026-12-07 · Árbol con archivos, recientes, filtro, crear y refresco verificados

## 0. Evaluación arquitectónica y criterio técnico

Cambios acotados y aditivos: el browse de UC-10 suma los `.sql` inmediatos de cada carpeta (mismo `AllowedPathPolicy`, sin lecturas nuevas fuera de raíces) y el `PUT /api/scripts/content` pasa a crear el archivo cuando el padre existe —sigue siendo la única vía de escritura, validada como siempre—. El resto es presentación en `LocalFolderPanel` + estado local (`localStorage` para recientes, como el workspace).

## Objetivo

Que *Archivos locales* se use como un explorador de verdad:

1. Árbol **carpeta + archivo**: expandir una carpeta muestra sus subcarpetas y sus `.sql`; clic en un archivo lo abre en el editor.
2. **Recientes**: las últimas 5 carpetas listadas, a un clic.
3. **Filtro** por nombre sobre la lista.
4. **Crear** un `.sql` nuevo y vacío en la carpeta listada (con aviso si ya existe).
5. **Actualizar** la lista conservando las casillas marcadas.

## Hallazgos

| Hoy | Problema |
| --- | --- |
| El árbol sólo muestra directorios | Hay que volver a la tabla para abrir un archivo |
| La carpeta se escribe o se navega de cero | Nada se recuerda entre sesiones (salvo la última, vía workspace) |
| No hay filtro ni creación | Listas largas inmanejables; crear un archivo exige salir a otro programa |
| Actualizar resetea las marcas | El effect de `data` vuelve a los `selected` del servidor |

## Flujo principal

1. El usuario expande una carpeta en *Explorar*: ve subcarpetas y `.sql` inmediatos.
2. Clic en un `.sql` → se fija esa carpeta como origen, se selecciona el archivo y se abre en su tab del editor.
3. Escribe en el filtro → la tabla muestra sólo coincidencias (las marcas no cambian).
4. Escribe un nombre y pulsa **Crear** → se crea el archivo vacío, aparece en la lista y queda marcado.
5. Pulsa **Actualizar** → la lista se recarga conservando las marcas vigentes.

## Flujos alternativos y excepciones

- **Nombre que ya existe:** error visible; no se sobrescribe nada.
- **Nombre con separadores (`\` o `/`):** se usa sólo el nombre de archivo (sin directorios).
- **Carpeta fuera de raíces:** el tree nunca la ofrece (validación UC-10 intacta).

## Diseño detallado

### API aditiva

- `ScriptBrowseDto` suma `Files: [{Path, Name}]` = `.sql` **inmediatos** ordenados por nombre (vacío en el nivel raíces).
- `PUT /api/scripts/content`: si el archivo no existe, crea cuando el **directorio padre existe** y está permitido (404 = carpeta inexistente/fuera de raíces). Guardar sobre archivo existente: igual que hoy.

### GUI (`LocalFolderPanel`)

- Árbol: hijos = `directories` + `files` del browse cacheado por carpeta; clic en archivo → `onOpenScript(item)` (resuelve el item desde un listado fresco de su carpeta).
- `App.openLocalScript`: fija carpetas/selección vía reducer y abre el script con `openScript` (sin cerrar otros tabs).
- Recientes: `localStorage['rewinddb.recentFolders']` (máx. 5, sin duplicados), registradas tras cada listado OK; chips clicables.
- Filtro: texto libre sobre `name`/`path` de la lista (sólo visual).
- Crear: input + botón; valida duplicado contra la lista vigente antes de llamar al PUT.
- Actualizar: re-lista conservando marcas (las nuevas entran con su `selected` del servidor).
- La tabla: el nombre del script es botón que abre el archivo.

## Criterios de aceptación

- [x] El árbol muestra archivos `.sql` por carpeta y clic en uno lo abre en el editor.
- [x] Las últimas 5 carpetas quedan en *Recientes* y se pueden reabrir con un clic.
- [x] El filtro reduce filas sin alterar marcas; crear genera el archivo (sin sobrescribir existentes) y aparece marcado.
- [x] Actualizar conserva las casillas tildadas/destildadas.
- [x] `npm test` **46/46**, `dotnet test` 71+3 omitidos, builds y CI en verde; smoke browse `Files` + PUT creando archivo (404 sin carpeta padre); 328 claves `.resx`.
