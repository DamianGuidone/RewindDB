# UC-03 — GUI web con Vite + React + TypeScript (SPA servida por la API)

- Issue: [#18](https://github.com/DamianGuidone/RewindDB/issues/18) (Fase 3) · [#19](https://github.com/DamianGuidone/RewindDB/issues/19) (Fase 4) · [#20](https://github.com/DamianGuidone/RewindDB/issues/20) (Fase 5) · [#21](https://github.com/DamianGuidone/RewindDB/issues/21) (Fase 6) · Rama: `feat/gui-react-spa` (activa) · Estado: **Completado — Fases 1 a 6; Avalonia retirada por decisión del usuario 2026-12-06**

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
| GUI actual | Avalonia convivió hasta la Fase 6; retirada el 2026-12-06 tras matriz de paridad y decisión explícita |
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
- Avalonia se retiró en la Fase 6 por decisión explícita del usuario; la SPA es la única GUI. La verificación manual en escritorio quedó registrada como limitación del entorno.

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
- [x] **Fase 4 — Paridad de pantallas completada (issue #19):** origen, plan, conexión, editor
  Monaco con diff/minimap, preview, apply, rollback, sugerencia de IA, modo prueba y resultados.
  Diseño detallado más abajo, especificado antes del código.
- [x] **Fase 5 — i18n y accesibilidad completada (issue #20):** 187 claves `.resx` a JSON, cultura
  es/en en caliente en SPA y API, alto contraste y accesibilidad. Diseño detallado más abajo.
- [x] **Fase 6 — Cortina completada (issue #21):** matriz en `docs/PARIDAD_GUI.md`; decisión de retirar
  `RewindDB.Ui` ejecutada en commit separado. Diseño detallado más abajo.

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

## Fase 4 — Diseño detallado (especificado antes del código)

Issue [#19](https://github.com/DamianGuidone/RewindDB/issues/19). Sub-unidades 4.1–4.5; cada una se cierra con tests, documentación viva y commit.

### Decisión del editor: Monaco local

Se adopta **Monaco Editor** servido desde el propio bundle (`monaco-editor` + `@monaco-editor/react` con `loader.config({ monaco })` y workers de Vite), **sin CDN**: la GUI se ejecuta en la máquina del usuario y debe funcionar sin red. Criterio técnico: Monaco ofrece *diff* y minimapa nativos y permite registrar un lenguaje SQL con `monarch` alimentado por las palabras clave del motor; CodeMirror 6 requiere extensiones adicionales para minimapa y su diff es menos directo. No hay contraposición de rendimiento: la aplicación es I/O-bound. El bundle es mayor, pero se carga una sola vez desde la API local.

`EngineDto` se amplía de forma **aditiva** con `Keywords: IReadOnlyList<string>`, tomado de `IDbProvider.Keywords` (ya usado por Avalonia). No cambia ningún DTO existente ni el comportamiento del backend; exige regenerar `openapi/v1.json`, `schema.d.ts` y el cliente TS.

### Estructura de la SPA

| Pieza | Responsabilidad | Contrato / consumo |
| --- | --- | --- |
| `src/state/appState.ts` | Estado único de la pantalla (origen, plan, carpeta de scripts, script activo, ejecución, trial) y tipos derivados | `useReducer` en `App`; sin lógica de dominio |
| `src/hooks/useAsync.ts` | Ejecuta una promesa y expone `data`, `loading`, `error`, `run` con abort | Todas las pantallas; evita duplicar estados de carga |
| `components/SourcePanel.tsx` | Selecciona origen, captura `SourceOptions`, lista `SourceChangeSet`, materializa en carpeta permitida | Props: `sources`, `onMaterialized(folder, scripts)`; usa `api.sourceChanges` / `api.materializeSource` |
| `components/PlanPanel.tsx` | Carpeta de scripts/rollback, botón "Calcular plan", lista ordenada con selección | Props: `folder`, `plan`, `onPlan`, `onSelect(script)`; usa `api.plans` |
| `components/SqlEditor.tsx` | Monaco: editor de script, diff contra rollback, minimapa, resaltado por `keywords` | Props: `value`, `original?`, `keywords`, `readOnly?`, `onChange?`; fallback accesible (`textarea`) en tests/entornos sin DOM real |
| `components/PreviewPanel.tsx` | Impacto estimado, avisos y tabla de sentencias | Usa `api.preview`; sólo lectura |
| `components/ExecutionPanel.tsx` | Resultados: mensajes del reporter, ejecutados/errores/tiempo, éxito | Usa `api.apply`, `api.rollback`, `api.undo` |
| `components/AiPanel.tsx` | Sugerencia de rollback revisable; **nunca la aplica** | Usa `api.suggest`; ofrece copiar al portapapeles/editor |
| `components/TrialPanel.tsx` | Probar / ejecutar / confirmar / descartar; heartbeat y aviso de expiración | Usa `api.beginTrial`, `executeInTrial`, `commitTrial`, `rollbackTrial`, `trialHeartbeat` |
| `components/ConnectionFields.tsx` | Carga perfiles guardados (`/api/profiles`) y proyectos (`/api/projects`) en el panel de conexión | Envuelve el paquete `db-connection-panel`, sin password |

`App.tsx` es el composition root: mantiene el estado, decide la pantalla activa y pasa props; no implementa reglas de negocio ni duplica DTOs. Cada componente es controlado y reutilizable; los tipos vienen de `src/api/client.ts` (derivado del OpenAPI).

### Flujo de la pantalla

1. **Origen (4.1):** catálogo de `/api/sources`; el usuario elige origen y opciones (`owner`, `repository`, …), consulta cambios y materializa en una carpeta permitida. Se guarda la carpeta resultante y se habilita el cálculo del plan.
2. **Plan (4.2):** `POST /api/plans` con esa carpeta; la lista respeta `order` y `selected`; al seleccionar un script se cargan `scriptContent(path)` y, si existe, `scriptContent(rollbackPath)`.
3. **Editor (4.3):** Monaco muestra el script y el diff contra su rollback, con keywords del motor seleccionado en la conexión. Sin escritura local fuera de las raíces permitidas.
4. **Ejecución (4.4):** preview (sólo lectura), apply (con `ExecutionOptionsDto`), rollback, undo y sugerencia IA. Los mensajes del `ApiProgressReporter` se muestran en el panel de resultados. Confirmación explícita antes de apply/rollback.
5. **Prueba (4.5):** `beginTrial` → `executeInTrial` → `commit`/`rollback`. Heartbeat cada 60 s mientras la pestaña esté visible. Un `404` cierra el modo prueba y avisa de la reversión por TTL (`Trial_Expired`); `beforeunload` no se usa como red de seguridad.

```mermaid
stateDiagram-v2
    [*] --> SinTrial
    SinTrial --> Abierta: POST /api/trials
    Abierta --> Abierta: POST /execute + heartbeat
    Abierta --> Confirmada: POST /commit
    Abierta --> Descartada: POST /rollback
    Abierta --> Expirada: 404 del servidor (TTL)
    Confirmada --> SinTrial
    Descartada --> SinTrial
    Expirada --> SinTrial: aviso a la SPA
```

### Reglas y seguridad de la Fase 4

- Ningún campo de password viaja al navegador; `ConnectionDto` sigue sin él y los secretos se leen en el servidor.
- La ruta de las operaciones de archivos se valida en el servidor (`AllowedPathPolicy`); la SPA no puede eludirla.
- La IA es sugerencia revisable y se muestra como texto; jamás se envía a `/api/apply` ni a `/api/trials/*` sin confirmación humana explícita.
- `ApiProgressReporter` sigue siendo singleton: limitación conocida para uso local monousuario, documentada en `MIDDLE.md`.
- Los textos de la SPA siguen en español por ahora; la i18n completa (Fase 5) los generará desde los `.resx`.

### Sub-unidades y criterios de aceptación

- [x] **4.1** Origen y catálogo con perfiles/proyectos: flujo de cambios y materialización con `fetch` simulado.
- [x] **4.2** Plan y carga de contenido: la lista muestra orden y selección; el editor recibe contenido real del endpoint.
- [x] **4.3** Monaco local con diff/minimap y keywords del motor: build sin CDN y fallback accesible en tests.
- [x] **4.4** Preview/apply/rollback/undo/IA con confirmación y panel de resultados; sin ejecución automática de IA.
- [x] **4.5** Trial con heartbeat, confirmación/descarte y manejo de 404 por expiración.
- [x] Cierre de fase: `dotnet build` 0/0, `dotnet test` 61/61, `npm test` 10/10, `npm run build` OK, OpenAPI/cliente TS regenerados y smoke HTTP sin regresiones. La matriz de paridad se documenta en la Fase 6.

## Fase 5 — Diseño detallado (especificado antes del código)

Issue [#20](https://github.com/DamianGuidone/RewindDB/issues/20). Sub-unidades 5.1–5.3.

### Fuente única de textos

Los `.resx` de `RewindDB.Infrastructure/Localization` (`Messages.resx` es-AR y
`Messages.en.resx` en) siguen siendo la **única fuente de verdad**. Se reutilizan
las claves `Ui*` existentes y se añaden claves `Web*` para los literales de la
SPA que aún no tenían clave. No se duplican textos en el cliente.

### 5.1 Generación de JSON y CI

Se amplía `.opencode/tools/check_resx_parity.py` con `--json-out DIR`: tras
verificar que ambos `.resx` tienen exactamente las mismas claves, escribe
`messages.es.json` y `messages.en.json` (objeto plano `clave → texto`) en
`src/RewindDB.Web/src/i18n/`. Es un script central reutilizable: no contiene
nombres de RewindDB en su lógica y se copia a `E:\Damian\Proyectos\Agente`.
La Puerta 2b de CI ejecuta la paridad/generación antes de `npm test` y
`npm run build`; si falta una clave, el job falla.

### 5.2 Cultura en caliente en la SPA y en la API

| Contrato | Definición | Consumidor |
| --- | --- | --- |
| `messages.es.json` / `messages.en.json` | 76+ claves generadas desde los `.resx` | `I18nProvider` |
| `I18nProvider` / `useI18n()` | `{ culture, setCulture, t(key, params?), highContrast, setHighContrast }`; persistencia en `localStorage`, `document.documentElement.lang` y `data-contrast` | `App` y todos los componentes |
| `t(key, params)` | Busca en el diccionario activo (fallback: es-AR → clave); sustituye `{nombre}` y `{0}`, con soporte de `{2:F2}` | Todas las pantallas y el paquete de conexión (`labels`) |
| `AmbientCultureTextLocalizer : ITextLocalizer` | Localizador que lee `CultureInfo.CurrentUICulture` en cada llamada, con fallback `es-AR` | API (en lugar del singleton con cultura fija) |
| `RequestCultureMiddleware` | Lee `?culture=` o `Accept-Language` (sólo `es`/`en`), fija `CurrentCulture`/`CurrentUICulture` por request | Host API; mensajes del `ApiProgressReporter` en la cultura elegida |

El selector de idioma de la SPA envía además `?culture=` en las llamadas a la
API mediante el cliente tipado (`api.setCulture`), de modo que los mensajes del
servidor y los textos del navegador usen la misma cultura. El cambio es
inmediato, sin recargar.

### 5.3 Accesibilidad y alto contraste

- Variables CSS (`--bg`, `--surface`, `--text`, `--muted`, `--border`, `--accent`, `--danger`, `--warning`) con un tema `[data-contrast='high']`. También aplica a las variables `--db-panel-*` del paquete de conexión y al tema `hc-black` de Monaco.
- Foco visible con `:focus-visible`, enlace de salto ("Saltar al contenido"), `aria-live` en estados y errores, `lang` dinámico, tablas con `th scope`, `fieldset/legend` en grupos y suficiente contraste de color.
- Preferencia `prefers-reduced-motion` y persistencia del tema en `localStorage`.

```mermaid
sequenceDiagram
    actor U as Usuario
    participant SPA as I18nProvider
    participant LS as localStorage
    participant API as RewindDB.Api
    participant L as AmbientCultureTextLocalizer
    participant R as .resx

    U->>SPA: elegir idioma / alto contraste
    SPA->>LS: guardar cultura y tema
    SPA->>SPA: t(clave) + document.lang/data-contrast
    SPA->>API: POST /api/apply?culture=en
    API->>L: Get(clave) con CurrentUICulture
    L->>R: ResourceManager(en)
    R-->>L: texto localizado
    L-->>API: mensaje del reporter
    API-->>SPA: ExecutionResultDto.messages
    SPA-->>U: textos coherentes en toda la pantalla
```

### Sub-unidades y criterios de aceptación

- [x] **5.1** Paridad y generación: 187 claves, JSON generados, CI con `git diff --exit-code`.
- [x] **5.2** Cultura en caliente: selector es/en, `t()` con interpolación, `?culture=` y `Accept-Language` verificados por HTTP.
- [x] **5.3** Accesibilidad: alto contraste persistente, `lang`, `aria-live`, foco visible, enlace de salto y Monaco `hc-black`.
- [x] Cierre: `dotnet build` 0/0, `dotnet test` 64/64, `npm test` 12/12, `npm run build` OK y smoke HTTP con cultura. La matriz Fase 6 queda para la cortina.

## Fase 6 — Diseño detallado (especificado antes de escribir la matriz)

Issue [#21](https://github.com/DamianGuidone/RewindDB/issues/21). Fase de cierre sin código de producción: documentación, evidencia y decisión.

### Objetivo y alcance

Publicar `docs/PARIDAD_GUI.md` con una matriz verificable por funcionalidad:
origen, plan, conexión, editor (resaltado/diff/minimapa), preview, apply,
rollback/undo, sugerencia IA, trial, resultados, i18n/temas/accesibilidad,
empaquetado y arranque. Cada fila indica cobertura en Avalonia y en la SPA,
evidencia (tests, smoke o código) y brechas residuales. No se retira `RewindDB.Ui` sin
decisión explícita del usuario.

### Criterios de la decisión

1. **Paridad funcional:** todas las operaciones que escriben en la BD están en
   la SPA y tienen confirmación y trazabilidad equivalentes.
2. **Paridad de presentación:** editor con keywords/diff/minimapa, temas e i18n
   equivalentes; se registran las diferencias aceptadas.
3. **Evidencia automatizada:** build 0/0, tests .NET y de la SPA en verde, smoke
   HTTP (SPA, cultura, rutas y fallback) sin regresiones.
4. **Verificación manual:** pendiente en este entorno (sin pantalla). Se documenta
   como paso del usuario antes de retirar Avalonia.
5. **Alternativas:** conservar Avalonia en paralelo; retirarlo en commit separado;
   o fusionar `feat/gui-react-spa` con ambas GUI vigentes.

```mermaid
flowchart TD
    A[Matriz de paridad publicada] --> B{Verificacion manual en escritorio?}
    B -->|Pendiente| C[Conservar Avalonia y registrar tarea]
    B -->|OK| D{Decision explicita del usuario}
    D -->|Conservar| E[Mantener RewindDB.Ui, documentar motivo]
    D -->|Retirar| F[Commit separado: slnx, refs, CI y docs]
    D -->|Merge con ambas| G[Merge a main sin retirar]
    F --> H[Build 0/0 y tests en verde]
    G --> H
    E --> H
```

### Sub-unidades y criterios de aceptación

- [x] **6.1** Matriz `docs/PARIDAD_GUI.md` con evidencia por fila y brechas explícitas.
- [x] **6.2** Limitación de verificación manual registrada en la matriz y en el issue.
- [x] **6.3** Decisión del usuario: **retirar `RewindDB.Ui`**, registrada y ejecutada en commit separado (`RewindDB.slnx`, referencia de tests y `ThemeServiceTests.cs`).
- [x] Cierre: `dotnet build` 0/0, `dotnet test` **62/62**, rama sincronizada.

## Criterios de aceptación

- [ ] `dotnet build RewindDB.slnx` → 0/0; `dotnet test` → 45/45 o superior.
- [ ] `npm test` y `npm run build` en verde; Storybook compila.
- [ ] `GET /` sirve la SPA; `POST /api/*` sigue respondiendo igual (sin regresiones para CLI/API).
- [ ] Ninguna credencial viaja al navegador; `ConnectionDto` sigue sin password.
- [x] Matriz Fase 6 documentada en `docs/PARIDAD_GUI.md` antes de retirar Avalonia.
