# UC-04 — Workbench de trabajo y origen local de archivos

- **ID:** UC-04 · **Issue:** [#22](https://github.com/DamianGuidone/RewindDB/issues/22) · **Rama:** `feat/gui-react-spa` · **Origen:** `docs/UX_REVIEW.md` (revisión aprobada por el usuario 2026-12-06)
- **Estado:** Implementado el 2026-12-07 · Fases 4.1–4.4 completadas · Shell tipo IDE aprobado por el usuario tras revisión intermedia

## Objetivo

Convertir la SPA en una herramienta de trabajo: el usuario ve y controla en todo momento qué archivos va a ejecutar, contra qué motor/base y con qué cambios guardados. Se elimina el flujo guiado por pasos y se añade como origen de primera clase un **listado de archivos `.sql` de una carpeta local del propio usuario**, accedido únicamente a través de la API con validación de rutas.

## Actores

- Desarrollador que aplica scripts en su máquina (usuario principal).
- Servicio `RewindDB.Api` (host de la SPA y fachada HTTP).
- Sistema de archivos local dentro de `RewindDB:AllowedRoots`.

## Precondiciones

- UC-03 completo (Fases 1–6); SPA con i18n, accesibilidad y Monaco local.
- `AllowedPathPolicy` configurada con las raíces permitidas (por defecto CWD + temporal).
- `IScriptRepository` disponible (empareja rollbacks por sufijo `_VOLVER.sql`).
- `gh` operativo y documentos vivos al día.

## Flujo principal

1. El usuario abre la SPA: ve paneles siempre accesibles (archivos/orígenes, plan, conexión, editor, ejecución, prueba e historial), sin pasos numerados.
2. En **Archivos locales** escribe o pega una carpeta; la API devuelve la ruta canónica, las raíces permitidas y los `.sql` encontrados con su rollback detectado.
3. El usuario marca/desmarca scripts; "Usar selección" fija la carpeta y la lista de rutas elegidas en el estado de trabajo.
4. El usuario calcula el plan: `POST /api/plans` con la selección; la tabla muestra sólo los scripts que se ejecutarán.
5. Selecciona un script: Monaco carga el script y su rollback (diff/minimap). Edita y pulsa *Guardar* (o `Ctrl+S`): `PUT /api/scripts/content` escribe el archivo permitido.
6. Puede crear/actualizar el rollback desde la sugerencia de IA con `PUT /api/scripts/rollback`; la IA sigue siendo revisable y nunca se aplica sola.
7. En **Ejecución** ve un resumen (scripts seleccionados, motor, base, `dryRun`, opciones) y, tras confirmación explícita, llama a `/api/preview` y `/api/apply`.
8. El resultado se muestra y se registra en el **Historial** local con hora, destino, scripts y mensajes; "Repetir" precarga la misma configuración.
9. El modo prueba sigue disponible con heartbeat y expiración por TTL (UC-03 Fase 4).

## Flujos alternativos y excepciones

- **Carpeta fuera de las raíces:** la API responde `400` con la ruta canónica y la UI muestra las raíces permitidas; no se expone lectura arbitraria.
- **Sin `.sql` en la carpeta:** la lista aparece vacía con aviso; el plan no se habilita.
- **Cambios sin guardar:** la confirmación de apply advierte que se ejecutará el archivo en disco; el usuario puede guardar antes.
- **Error de escritura:** `400/404` con `ProblemDetails`; el editor mantiene el buffer y muestra el error sin perder el texto.
- **Cultura:** los nuevos textos proceden de los `.resx` (claves `Local*`); la API responde en la cultura de `?culture=`/`Accept-Language`.

## Postcondiciones

- Los casos de uso de `Application` y el backend hexagonal no cambian; sólo se añaden DTOs y endpoints en la capa API.
- Ningún archivo fuera de `AllowedRoots` se lee ni se escribe; ningún password viaja al navegador.
- El editor guarda en disco antes de aplicar cuando el usuario lo pide; apply ejecuta exactamente los scripts seleccionados.

## Reglas de negocio

- Un script se ejecuta **sólo** si está en la selección; el orden lo decide `BuildExecutionPlan`.
- El rollback se empareja por `_VOLVER.sql` y se crea junto al script; IA nunca ejecuta.
- Las rutas se validan en servidor (`AllowedPathPolicy.Require(path, ".sql")`).
- Toda pieza nueva es reutilizable: componentes con props tipadas y endpoints con contrato público.

## Diagrama de secuencia

```mermaid
sequenceDiagram
    actor U as Usuario
    participant W as Workbench (SPA)
    participant A as RewindDB.Api
    participant P as AllowedPathPolicy
    participant R as IScriptRepository

    U->>W: elegir carpeta local
    W->>A: GET /api/scripts/list?folder=…
    A->>P: Require(folder) + raices
    A->>R: LoadAsync(folder, null)
    R-->>A: ScriptGroup con *_VOLVER.sql emparejados
    A-->>W: carpeta canonica + raices + scripts
    U->>W: marcar scripts y editar SQL
    W->>A: PUT /api/scripts/content {path, content}
    A->>P: Require(path, .sql)
    A->>R: SaveAsync
    U->>W: confirmar apply
    W->>A: POST /api/plans y /api/apply {selectedPaths}
    A->>R: LoadAsync + aplicar.Selected
    A-->>W: ExecutionResultDto + mensajes
    W->>W: historial en localStorage
```

## Fases

1. [x] **4.1 — Workbench sin pasos:** eliminado `step`; paneles siempre visibles y colapsables; tras la revisión del usuario se transformó en **shell tipo IDE**: barra de actividad con **iconos SVG y tooltips** (sin números), barra lateral y panel inferior redimensionables (`ResizeHandle`), barra de estado con escudo de seguridad, paleta de comandos (`Ctrl+Shift+P`) y **manual integrado** (`docs/GUI_MANUAL.md`). Espaciado compacto: cabecera reducida a una línea y paddings/gaps ajustados. `Panel` se definió fuera de `App` para evitar remontados.
2. [x] **4.2 — Origen local:** `GET /api/scripts/list`, DTOs `ScriptListDto`/`ScriptListItemDto`, `LocalFolderPanel` con casillas, rollbacks detectados y raíces permitidas; OpenAPI y cliente TS regenerados.
3. [x] **4.3 — Control de ejecución:** `selectedPaths` en `PlanRequest`/`ApplyRequest`/`PreviewRequest` y `ApplySelection` en la API; `PUT /api/scripts/content` y `PUT /api/scripts/rollback`; resumen embebido y aviso de cambios sin guardar.
4. [x] **4.4 — Productividad:** historial en `localStorage` con "Repetir", `Ctrl+S` (guardar script/rollback), `Ctrl+Shift+P` (paleta), `Alt+1..8` (paneles), persistencia de carpeta/engine/tema/idioma. Consola de pruebas en el panel inferior con ejecución en transacción y filas/errores.

## Criterios de aceptación

- [x] `dotnet build` 0/0 y `dotnet test` **62/62**; `npm test` **19/19** y `npm run build` OK.
- [x] Smoke HTTP: listado 200 dentro de raíz y 400 fuera; guardado de script y rollback 200; selección respetada (`selectedPaths=[a.sql]` → count 1, `[]` → count 0); SPA 200, 404 API y fallback 200.
- [x] La SPA no lee archivos locales directamente y no envía credenciales.
- [x] Los textos nuevos salen de los `.resx` (249 claves en paridad, incluido el manual integrado).
- [x] Ningún script se ejecuta sin confirmación explícita ni sin estar en la selección.
