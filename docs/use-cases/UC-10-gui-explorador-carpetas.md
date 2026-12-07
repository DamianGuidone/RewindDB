# UC-10 — Explorador de carpetas en Archivos locales

- **ID:** UC-10
- **Issue:** [#29](https://github.com/DamianGuidone/RewindDB/issues/29)
- **Rama:** `feat/gui-ide-tabs`
- **Estado:** Implementado el 2026-12-07 · Explorador de árbol y precarga verificados

## 0. Evaluación arquitectónica y criterio técnico

Sin cambio estructural: el navegador no puede leer rutas del disco, así que la exploración se sirve desde la API validada por `AllowedPathPolicy` (mismo criterio que `/api/scripts/list`). Un endpoint de lectura aditivo (`GET /api/scripts/browse`, hijos inmediatos) alcanza para un árbol lazy tipo VS Code sin exponer nada fuera de las raíces permitidas. El envoltorio de escritorio (Tauri/Electron) queda fuera de alcance: es una decisión posterior y separada.

## Objetivo

Que la vista *Archivos locales* no se vea vacía ni muda:

1. Mostrar siempre las **raíces permitidas** y cómo listar.
2. Ofrecer un **explorador de árbol** (botón *Explorar*) para elegir la carpeta navegando, sin escribir rutas a mano.
3. Precargar la carpeta persistida del workspace y listar automáticamente.

## Actores

- Usuario que busca sus `.sql` en su propia máquina.
- API (`AllowedPathPolicy`, repositorio de scripts).
- Vista *Archivos locales* (`LocalFolderPanel`).

## Precondiciones

- UC-04/05 aplicados: la API lista `.sql` de carpetas permitidas con sus rollbacks.
- Diagnóstico 2026-12-07: `C:\RewindDB\scripts` responde 400 (fuera de raíces por defecto: directorio de trabajo + temporal) y la vista no mostraba raíces ni guía antes del primer listado.

## Hallazgos

| # | Problema | Causa |
| --- | --- | --- |
| 1 | Vista «vacía» al abrir | Sin texto-guía, sin raíces visibles y sin listado automático |
| 2 | Carpeta persistida no aparece | El input del panel es estado local, desconectado del workspace |
| 3 | Escribir rutas a mano | No hay explorador; el navegador no lee el disco |

## Flujo principal

1. El usuario abre *Archivos locales*: ve la carpeta persistida (si hay), las raíces permitidas y la ayuda breve.
2. Pulsa **Explorar**: se despliega el árbol desde las raíces permitidas.
3. Expande carpetas (hijos inmediatos, lazy) y pulsa una carpeta: se carga como *Carpeta local* y se listan sus `.sql` sin ejecutar nada.
4. Marca scripts y pulsa **Usar selección** (comportamiento actual).

## Flujos alternativos y excepciones

- **Carpeta fuera de raíces:** el árbol nunca la ofrece; si se escribe a mano, el error 400 se muestra con las raíces debajo.
- **Carpeta sin `.sql`:** mensaje claro «No hay scripts .sql en esta carpeta» (existente).
- **Raíz vacía:** el nodo se muestra sin hijos; no rompe la navegación.

## Postcondiciones

- La carpeta elegida queda en el input y en el workspace persistido.
- Nada fuera de `AllowedRoots` es listable ni explorable.

## Reglas de negocio

- El árbol sólo contiene rutas dentro de las raíces permitidas (validación en servidor).
- Explorar/listar nunca ejecuta SQL; ejecutar sigue pasando por prueba/confirmación.
- Textos nuevos desde `.resx` (es-AR/en) con paridad de claves.

## Diagrama de secuencia

```mermaid
sequenceDiagram
    actor U as Usuario
    participant GUI as Archivos locales
    participant API as RewindDB.Api
    participant Pol as AllowedPathPolicy

    U->>GUI: abrir vista / pulsar Explorar
    GUI->>API: GET /api/scripts/browse (sin carpeta)
    API->>Pol: Roots
    API-->>GUI: raíces + hijos inmediatos
    U->>GUI: expandir una carpeta
    GUI->>API: GET /api/scripts/browse?folder=…
    API->>Pol: Require(folder)
    API-->>GUI: subcarpetas inmediatas
    U->>GUI: elegir carpeta
    GUI->>API: GET /api/scripts/list?folder=…
    API-->>GUI: .sql + rollbacks + raíces
```

## Diseño detallado

### API aditiva

`GET /api/scripts/browse?folder=` → `ScriptBrowseDto { Folder?, Roots, Parent?, Directories: [{ Path, Name }] }`. Sin `folder`: `Folder=null` y `Directories` = las raíces. Con `folder`: valida con `policy.Require`, 404 si no existe, 400 si está fuera de raíces. Sólo hijos inmediatos (disco: `Directory.EnumerateDirectories`, ordenado).

### GUI

- `LocalFolderPanel`: prop `initialFolder`; al montar pide `browse` (raíces) y, si hay carpeta persistida, lista automáticamente.
- Botón **Explorar** (icono carpeta) que despliega/colapsa el árbol؛ nodos expandibles con chevron; clic en el nombre elige la carpeta.
- Debajo del formulario, siempre visibles: raíces permitidas y ayuda breve.

## Criterios de aceptación

- [x] Al abrir *Archivos locales* se ven raíces permitidas y ayuda, sin venir de un listado.
- [x] El árbol navega raíces → subcarpetas (lazy) sólo dentro de raíces permitidas; elegir una carpeta la carga y lista sus `.sql`.
- [x] La carpeta persistida del workspace aparece precargada y se lista sola.
- [x] `npm test` **37/37**, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 62/62; smoke HTTP de browse (hijos dentro de raíces, 400 fuera) y 301 claves `.resx`.
