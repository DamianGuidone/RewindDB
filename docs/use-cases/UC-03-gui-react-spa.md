# UC-03 — GUI web con Vite + React + TypeScript (SPA servida por la API)

- Issue: [#18](https://github.com/DamianGuidone/RewindDB/issues/18) (Fase 3) · Rama: `feat/gui-react-spa` (activa) · Estado: En progreso — **Fases 1, 2 y 3 completadas, Fase 4 en progreso**

## Objetivo

Migrar la presentación de RewindDB de Avalonia a una SPA de Vite + React + TypeScript,
manteniendo intactos `Domain`, `Application` y `Infrastructure`. La API de Minimal
APIs pasa a ser el único adaptador de entrega hacia la GUI: sirve el build estático
en producción y actúa como proxy de desarrollo con Vite.

Motivo aprobado por el usuario (2026-12-04): mejor presentación, componentes
reutilizables en otros proyectos (en particular el panel de conexión a BD) y
ecosistema de editor (Monaco/CodeMirror) para el diff de scripts. **No hay
fundamentos de rendimiento que favorezcan Avalonia**: la carga es I/O-bound;
el costo de un roundtrip HTTP local es despreciable frente a una operación de BD.

## Decisión de alcance

| Tema | Decisión |
| --- | --- |
| Entrega | SPA servida por la API (`wwwroot`), Vite + proxy en desarrollo |
| GUI actual | Avalonia y React conviven hasta paridad funcional; no se borra en este hito |
| Componente de conexión | Paquete npm `db-connection-panel` con Storybook y Vitest |
| Secretos | Siguen en el entorno del servidor; `ConnectionDto` no viaja con password |
| Backend | Clean + Hexagonal sin cambios estructurales; sólo endpoints lectores y ciclo de vida de trials |

## Actores

- Usuario de la GUI (navegador, misma máquina o red local).
- Desarrollador que reutiliza `db-connection-panel` en otro proyecto.
- Servicio `RewindDB.Api` (host de la SPA y fachada HTTP de los casos de uso).
- Sistema externo: motores de BD, Azure DevOps, GitHub, GitLab, git local, Ollama/Gemini.

## Precondiciones

- `dotnet build` y `dotnet test` en verde (45/45 al momento de escribir este UC).
- API con OpenAPI 3.1 en `/openapi/v1.json` y Swagger UI en `/swagger`.
- Toolchain Node (Vite, TypeScript, Vitest, Storybook) disponible en CI.
- La API se expone en `localhost` o red local, con rutas de scripts permitidas explícitamente.

## Flujo principal

1. El usuario abre la SPA servida por la API (`GET /` → `index.html` + assets).
2. La SPA consulta `GET /api/engines` y `GET /api/sources` para poblar los selectores.
3. El componente `ConnectionPanel` recibe `engines` por props, captura servidor/base/usuario y
   timeouts, y emite `onChange` / `onSubmit`. No contiene lógica de BD ni secretos.
4. La SPA llama a los endpoints lectores (ruta de scripts, contenido de script, cambios de origen)
   y construye el plan con `POST /api/plans`.
5. El editor muestra el diff script/rollback con Monaco/CodeMirror (resaltado, minimapa, diff)
   usando las palabras clave informadas por el motor (`/api/engines`).
6. El usuario ejecuta `POST /api/preview`, `POST /api/apply` o `POST /api/rollback`; los mensajes
   del `ApiProgressReporter` se muestran en el panel de resultados.
7. Para el modo prueba: `POST /api/trials` abre la transacción, `/api/trials/{id}/execute`
   ejecuta sentencias, `/commit` o `/rollback` la cierra. La SPA envía un heartbeat y la API
   revierte automáticamente los trials inactivos (TTL).
8. `POST /api/rollback-suggest` muestra la sugerencia de IA **sin aplicarla nunca**.

## Flujos alternativos y excepciones

- **Sin conexión con la API:** la SPA muestra estado de error y reintento; no ejecuta nada localmente.
- **Error de proveedor (motor caído, login, timeout):** la API responde `400/502` con `ProblemDetails`;
  la SPA lo muestra en el panel de resultados sin exponer credenciales.
- **Trial expirado o id inexistente:** `404` → la SPA cierra el modo prueba y avisa que la
  transacción fue revertida por el servidor.
- **Cierre de pestaña:** no se puede confiar en `beforeunload`; el TTL del servidor es la red de seguridad.
- **Cultura:** el selector envía `?culture=en` o cabecera `Accept-Language`; la API localiza los mensajes
  con el mismo `ResourceTextLocalizer` que CLI/Avalonia. La SPA genera sus textos desde los `.resx`.
- **Ruta de scripts fuera de la raíz permitida:** la API la rechaza; nunca se expone lectura arbitraria de archivos.

## Postcondiciones

- Los casos de uso de `Application` no cambian y siguen siendo los únicos que escriben en la BD.
- `dotnet build`/`dotnet test` siguen en verde; `npm test` y `npm run build` pasan en CI.
- Storybook del paquete de conexión compila y muestra los estados documentados.
- La GUI Avalonia sigue funcionando hasta la Fase 6; se decide su retiro sólo con paridad comprobada.

## Reglas de negocio

- Idempotencia por `rewinddb_journal`, rollback en orden inverso y confirmación explícita: sin cambios.
- La IA es sugerencia revisable; nunca ejecución automática.
- Cero datos/nombres de cliente; secretos sólo por entorno del servidor.
- Contratos TS generados o derivados de los DTOs de `RewindDB.Api`; no se duplica lógica de dominio en el cliente.
- El paquete de conexión no depende de `RewindDB.Domain`: usa tipos estructurales (`EngineOption`,
  `ConnectionValue`) para poder copiarse a otros proyectos.

## Diagrama de secuencia

```mermaid
sequenceDiagram
    actor U as Usuario
    participant SPA as Vite/React (wwwroot)
    participant P as ConnectionPanel (paquete npm)
    participant API as RewindDB.Api
    participant UC as Application (casos de uso)
    participant DB as Motor de BD

    U->>SPA: abrir GUI
    SPA->>API: GET /api/engines, /api/sources
    API-->>SPA: capacidades + orígenes
    SPA->>P: props engines / value
    U->>P: servidor, base, usuario
    P-->>SPA: onSubmit(ConnectionValue)
    SPA->>API: POST /api/plans, /api/apply, /api/trials
    API->>UC: ejecutar caso de uso
    UC->>DB: sentencias (IDbProvider)
    DB-->>UC: resultados
    UC-->>API: reporte + mensajes localizados
    API-->>SPA: DTO + ProblemDetails
    SPA-->>U: editor, resultados, modo prueba
```

## Fases (Backlog → En Progreso → Completadas)

- [x] **Fase 1 — Cimientos:** proyecto `src/RewindDB.Web` (Vite + React + TS), cliente tipado desde
  OpenAPI, Vitest + Testing Library, proxy de desarrollo, servir `wwwroot` desde la API, CI con Node.
  Verificación: `npm test` 2/2, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 45/45 y smoke HTTP
  (SPA, health, planes, apply dry-run, 404 de `/api/*` y fallback SPA).
- [x] **Fase 2 — Paquete `db-connection-panel`:** props tipadas, estados (carga/error/deshabilitado),
  historias de Storybook, README con tabla de props y tests Vitest. Verificación: 8 tests, build con
  `.d.ts`, `npm pack --dry-run` (10 kB) y Storybook compila. La SPA consume el paquete por `file:`
  con `resolve.dedupe` para evitar dos copias de React.
- [x] **Fase 3 — Endpoints lectores:** contenido de script, listado/uso de cambios de origen,
  perfiles/proyectos; validación de rutas permitidas y TTL de trials. Verificación: build 0/0,
  61/61 tests, 76 claves en paridad, `npm test` 5/5, OpenAPI y cliente TS regenerados y smoke HTTP.
- [ ] **Fase 4 — Paridad de pantallas:** origen, plan, conexión, editor Monaco con diff/minimap,
  preview, apply, rollback, sugerencia de IA, modo prueba y resultados.
- [ ] **Fase 5 — i18n y accesibilidad:** generar JSON desde las 75 claves `.resx`, cambio de cultura
  en caliente, alto contraste; extender `check_resx_parity.py`.
- [ ] **Fase 6 — Cortina:** matriz de paridad frente a Avalonia, verificación manual en escritorio y
  decisión explícita de retirar o conservar el proyecto `RewindDB.Ui`.

## Fase 3 — Diseño detallado (especificado antes del código)

### Endpoints lectores nuevos

| Método y ruta | Request | Response 200 | Errores |
| --- | --- | --- | --- |
| `GET /api/scripts/content?path=…` | query `path` (ruta local) | `ScriptContentDto { path, content }` | 400 si la ruta está fuera de las raíces permitidas o no es `.sql`; 404 si no existe |
| `POST /api/sources/changes` | `SourceChangesRequest { sourceId, options? }` | `SourceChangesDto { sourceId, sets[] }` (id, nombre, origen y cambios con `path`, `kind`, `origin` y contenido) | 400 si el origen es desconocido o falla el proveedor |
| `POST /api/sources/materialize` | `MaterializeSourceRequest { sourceId, changeId, outputFolder, options? }` | `MaterializedScriptsDto { count, scripts[] }` con `origin` por script | 400 si la carpeta está fuera de las raíces; 404 si no existe el `changeId` |
| `GET /api/profiles` | — | `ProfileDto[]` (sin secretos; perfiles nunca guardan password) | — |
| `GET /api/projects` | — | `ProjectDto[]` (nombre, perfil, BD, carpetas, habilitado) | — |
| `POST /api/trials/{id}/heartbeat` | — | `TrialStatusDto { id, status: "active" }` | 404 si el trial ya expiró o no existe |

`SourceOptionsDto` replica los parámetros ya usados por la CLI (`owner`, `repository`, `baseRef`, `project`,
`host`, `path`, `organization`) y **nunca incluye tokens**: ésos siguen viniendo del entorno del servidor.
`Infrastructure/Sources/SourceProviderFactory` construye el proveedor por id a partir de esas opciones;
es reutilizable por CLI, API y futuros adaptadores sin depender de DTOs HTTP.

### Política de rutas permitidas

`Infrastructure/Security/AllowedPathPolicy` resuelve cada ruta a `Path.GetFullPath`, recorta separadores
finales y la compara por prefijo de directorio contra una lista de raíces (comparación insensible a
mayúsculas en Windows). Configuración: `RewindDB:AllowedRoots` (array). Si no se configura, se usan el
directorio de trabajo y el temporal del sistema, con aviso en logs. La lectura de contenido sólo acepta
archivos `.sql`; la materialización de orígenes exige que `outputFolder` esté permitida. Los endpoints
existentes (`/api/plans`, `/api/apply`, …) conservan su contrato para no romper CLI/API: la política se
aplica a las operaciones nuevas de lectura/escritura de archivos de la Fase 3 y se documenta como
limitación conocida hasta su adopción general.

### Ciclo de vida de trials (TTL)

- `Trial` incorpora `LastActivityAt`; `BeginAsync` y `ExecuteAsync` lo actualizan con `IClock`.
- `POST /api/trials/{id}/heartbeat` llama a `TrialService.Touch(id)`, que rechaza trials cerrados.
- `TrialService.ExpireIdleAsync(idleTimeout)` revierte y disposa toda sesión `Open` cuya inactividad
  supere el umbral, la quita del `TrialRegistry` y reporta un mensaje localizado (`Trial_Expired`).
- `TrialExpiryWorker` (hosted service, `PeriodicTimer`) barre cada `RewindDB:TrialSweepSeconds`
  (default 30) con umbral `RewindDB:TrialIdleMinutes` (default 5). Un id expirado desaparece del
  registro: la siguiente llamada devuelve 404 y la SPA cierra el modo prueba. `beforeunload` no se usa
  como red de seguridad.

```mermaid
sequenceDiagram
    participant SPA as SPA (Fase 4)
    participant API as RewindDB.Api
    participant P as AllowedPathPolicy
    participant PR as Proveedor de origen / IProjectRepository
    participant S as TrialService + worker

    SPA->>API: GET /api/scripts/content?path=…
    API->>P: Require(path) + extensión .sql
    P-->>API: ruta canónica o 400
    API-->>SPA: contenido para el editor

    SPA->>API: POST /api/sources/changes {sourceId, options}
    API->>PR: ListAsync / GetAsync
    API-->>SPA: conjuntos y cambios SQL
    SPA->>API: POST /api/sources/materialize {outputFolder}
    API->>P: Require(outputFolder)
    API-->>SPA: scripts con origin

    SPA->>API: GET /api/profiles, /api/projects
    API-->>SPA: catálogo sin secretos

    loop cada TrialSweepSeconds
        S->>S: ExpireIdleAsync(TrialIdleMinutes)
        S-->>API: trials expirados (rollback + 404 posterior)
    end
    SPA->>API: POST /api/trials/{id}/heartbeat
    API->>S: Touch(id)
    API-->>SPA: 200 active o 404 si expiró
```

### Criterios de aceptación de la Fase 3 (verificados)

- [x] `dotnet build` 0/0 y `dotnet test` **61/61** (16 nuevos: ruta, fábrica de orígenes y TTL).
- [x] Smoke HTTP: contenido de script dentro/fuera de raíz (200/400), cambios de origen con git local,
      perfiles/proyectos, heartbeat y 404 tras expiración forzada por configuración (`TrialSweepSeconds=1`,
      `TrialIdleMinutes=0`); el worker registró el rollback del trial.
- [x] Cliente TS y `schema.d.ts` regenerados desde el OpenAPI actualizado; `npm test` **5/5** y `npm run build` en verde.
- [x] Sin secretos en el body ni en respuestas; `ConnectionDto` sigue sin password. `Trial_Expired` suma la clave 76 por idioma.

## Criterios de aceptación

- [ ] `dotnet build RewindDB.slnx` → 0/0; `dotnet test` → 45/45 o superior.
- [ ] `npm test` y `npm run build` en verde; Storybook compila.
- [ ] `GET /` sirve la SPA; `POST /api/*` sigue respondiendo igual (sin regresiones para CLI/API).
- [ ] Ninguna credencial viaja al navegador; `ConnectionDto` sigue sin password.
- [ ] Matriz Fase 6 documentada antes de retirar Avalonia.
