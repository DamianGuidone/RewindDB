# MIDDLE.md — Mapa de influencias cruzadas

Última actualización: 2026-12-08

Documento vivo de impacto: qué contrato toca qué adaptador y qué se ve afectado al cambiarlo. Equivale al mapa de DTOs / commands / events / endpoints / hooks y componentes de UI en un proyecto React.

## Contratos del dominio (puertos)

| Puerto | Implementaciones | Consumidores |
| --- | --- | --- |
| `IDbProvider` | 9 proveedores en `Infrastructure/Providers` (`DbProviderRegistry`) | `ExecutePlan`, `ExecuteRollback`, `PreviewImpact`, `TrialService`, `RollbackRunner`, API, CLI, GUI (resaltado por `Keywords`) |
| `IScriptRepository` | `FileSystemScriptRepository` | `LoadScripts`, `BuildExecutionPlan`(vía `ScriptGroup`), `ExecutePlan`, `PreviewImpact`, `SuggestRollback`, GUI |
| `IProjectRepository` | `JsonProjectRepository` | CLI `profiles`, GUI futura |
| `ISourceChangeProvider` | 6 orígenes (`SourceProviderRegistry`) | `LoadScripts` + `SourceChangeMaterializer`, CLI `source …`, GUI WIP |
| `IRollbackGenerator` | `OllamaRollbackGenerator`, `GeminiRollbackGenerator` (`RollbackGeneratorResolver`) | `SuggestRollback`, CLI `rollback-suggest`, endpoint `/api/rollback-suggest`, GUI WIP |
| `ITextLocalizer` | `ResourceTextLocalizer` (`Messages.resx` / `Messages.en.resx`), `PassthroughTextLocalizer`, **`AmbientCultureTextLocalizer`** (por request en la API) | Casi todos los casos de uso, CLI, API, SPA, **`TrialRegistry`** (claves `Ui*`, `Web*`, `Preview_*`, `Exec_*`, `Rollback_*`, `Trial_*`, `WarningPrefix`) |
| `IProgressReporter` | `ConsoleReporter` (CLI), `ApiProgressReporter` (API, singleton con limitación monousuario) | `ExecutePlan`, `RollbackRunner`, `TrialService` |
| `IClock` | `SystemClock` | `ExecutePlan`, `TrialService`, `RollbackRunner`, tests deterministas |

## Entidades que viajan entre capas

`ScriptFile`, `ScriptGroup`, `ExecutionPlan`, `ExecutionOptions`, `ExecutionReport`, `ImpactReport`, `RollbackSuggestion`, `Trial`, `ConnectionProfile`, `ProviderCapabilities`, `SourceChange`.

**Regla:** las entidades de dominio crosses capas; los DTOs de `RewindDB.Api/Dtos.cs` son el contrato HTTP y no se usan en `Domain`.

## Casos de uso → superficies

| Caso de uso (`Application/UseCases`) | CLI | API | GUI (Avalonia; React en UC-03) |
| --- | --- | --- | --- |
| `LoadScripts` / `BuildExecutionPlan` | `plan` | `/api/plan` | `LoadFolder`, `LoadSource`, `PlanList` |
| `ExecutePlan` | `apply` | `/api/apply` | `ApplyPlan` |
| `ExecuteRollback` / `UndoApplied` | `rollback`, `undo` | `/api/rollback`, `/api/undo` | (no conectado aún) |
| `TrialService` (Application/Services) | `trial` | `/api/trial*` | `RunTrialAndDiscard`, `CommitButton`, `DiscardButton` |
| `PreviewImpact` | `preview` | `/api/preview` | `ShowPreview` |
| `SuggestRollback` | `rollback-suggest` | `/api/rollback-suggest` | `Suggest` |

## Impacto del Issue #7 (implementado en `feat/gui-real`)

**Archivos tocados:** `src/RewindDB.Ui/MainWindow.axaml`, `MainWindow.axaml.cs`, `App.axaml.cs`, `UiProgressReporter.cs`, `UiDependencies.cs` (nuevo), `UiTextLocalizer.cs` (nuevo), `RewindDB.Ui.csproj`, `Messages.resx`, `Messages.en.resx`, `.opencode/tools/check_resx_parity.py` (nuevo).

**Contratos introducidos:**

| Contrato | Definición | Consumidor |
| --- | --- | --- |
| `UiDependencies` | `ISourceProviderResolver`, `IDbProviderResolver`, `IRollbackGeneratorResolver`, `IScriptRepository`, `IClock`, `UiTextLocalizer` | `MainWindow` (inyectado por `App`) |
| `UiTextLocalizer : ITextLocalizer` | `Func<string, ITextLocalizer>` + `Switch(culture)` | `MainWindow`, `UiProgressReporter`, todos los casos de uso de la ventana |
| `UiProgressReporter : IProgressReporter` | `Action<string>` + localizador → `ResultBox.Text`, resumen vía clave `Summary` | `ExecutePlan`, `RollbackRunner`, `TrialService` |

**Claves i18n:** las 19 del WIP más `UiFolder`, `UiError`, `UiTrialNone`, `UiTrialOpen`; `UiTrialRun` pasa a "Probar (sin confirmar)" / "Run (uncommitted)". Paridad verificada: **72 claves** en ambos `.resx` con `.opencode/tools/check_resx_parity.py`.

**Componentes UI afectados:** `SourceCombo/SourceList`, `FolderBox`, `PlanList`, `EngineCombo`, `ServerBox/DatabaseBox/UserBox`, `ScriptEditor/RollbackEditor`, `HighlightBox`, `ResultBox`, `TrialScriptBox`, `Minimap`.

**Deuda resuelta:** `App.OnFrameworkInitializationCompleted` es el composition root; `MainWindow` ya no compone adaptadores de `Infrastructure`. `RewindDB.Ui.csproj` referencia `Application` explícitamente. `AVLN3001` se suprime con comentario: la ventana se crea por DI, no por URI XAML.

**Decisiones funcionales:** el plan de `ApplyPlan` se construye con `DryRun: false` y `CommitPerScript: true`; `PreviewImpact` sigue siendo sólo lectura. `Probar` deja el trial abierto y `Confirmar`/`Descartar` deciden; al cerrar la ventana se llama `RollbackAllAsync`. El resumen de ejecución lo escribe el reporter (sin duplicados).

**Estado:** build **0 errores / 0 advertencias**, **40/40 tests**. Ver `TASKS.md` → Completadas y `UC-01`.

## Impacto del Issue #3 (UC-02, rama `fix/i18n-mensajes-internos`)

**Archivos tocados:** `src/RewindDB.Application/Services/TrialService.cs`, `TrialRegistry.cs`, `src/RewindDB.Infrastructure/Localization/Messages.resx`, `Messages.en.resx`, `tests/RewindDB.Tests/ApplicationLocalizationTests.cs` (nuevo), `docs/use-cases/UC-02-i18n-mensajes-internos.md` (nuevo).

**Contratos introducidos / cambiados:**

| Contrato | Definición | Consumidor |
| --- | --- | --- |
| `TrialRegistry(ITextLocalizer? text = null)` | Inyecta localizador; por defecto `PassthroughTextLocalizer`. `Get` lanza `KeyNotFoundException` con `Trial_NotFound` | `TrialService` (lee el localizador que ya recibe del host) |
| `TrialService.EnsureOpen` | De `static` a de instancia; lanza `InvalidOperationException` con `Trial_AlreadyClosed` | `ExecuteAsync`, `CommitAsync`, `RollbackAsync` |
| `Trial_Result` sin error | Usa `Trial_Ok` en vez del literal `"OK"` | `TrialService.ExecuteAsync` → reporter |

**Claves i18n nuevas (3 por archivo):** `Trial_Ok`, `Trial_AlreadyClosed`, `Trial_NotFound`. Paridad verificada: **75 claves** en ambos `.resx` con `.opencode/tools/check_resx_parity.py`.

**Notas de alcance:** `ExecutePlan` y `RollbackRunner` ya consumían `Exec_*`/`Rollback_*` desde `5e20187`; se conservan. El único literal restante en `Application` es el prompt del sistema para IA en `RollbackPrompt.cs` (inglés intencional, no es texto de UI). `"OK"` en `ScriptFile.Message`/`RollbackMessage` pertenece a `Domain` y es un token de estado, fuera del alcance del issue.

**Verificación:** build **0 errores / 0 advertencias**, **45/45 tests** (40 existentes + 5 nuevos), paridad 75. Smoke de CLI: `rewind plan --culture en` → `Plan: 1 scripts`; `rewind apply --culture en --dry-run` → `Summary: applied 0, errors 0, time 0.00s`. Sin red ni motores reales.

## Decisión de UI (UC-03, aprobada 2026-12-04 — en progreso)

El usuario aprobó migrar la presentación a **Vite + React + TypeScript**, servida por la API
(`wwwroot`), manteniendo Avalonia hasta paridad. No hay impedimento de rendimiento: la app es
I/O-bound. Backend `Domain`/`Application`/`Infrastructure` **sin cambios estructurales**.

### Fase 1 — implementada (rama `feat/gui-react-spa`)

**Archivos tocados:** `src/RewindDB.Web/` (nuevo: `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `README.md`, `openapi/v1.json`, `src/api/{schema.d.ts,client.ts}`, `src/App.tsx`, `src/main.tsx`, `src/styles.css`, `src/test/setup.ts`, `src/App.test.tsx`), `src/RewindDB.Api/Program.cs`, `Endpoints/ApiEndpoints.cs`, `Dtos.cs`, `RewindDB.Api.csproj`, `.github/workflows/ci.yml`, `.gitignore`.

| Contrato | Definición | Consumidor |
| --- | --- | --- |
| `src/api/schema.d.ts` | Tipos TS generados por `openapi-typescript` desde `openapi/v1.json` (captura del contrato real) | `src/api/client.ts` |
| `src/api/client.ts` | Cliente `fetch` tipado para los 13 endpoints; `ApiError` con `ProblemDetails.detail` | `App` y futuras pantallas |
| `HealthDto`, `TrialStatusDto` | DTOs nuevos para respuestas antes anónimas | `/api/health`, `/api/trials/{id}/commit|rollback` |
| `.Produces<T>()` en los 13 endpoints | El OpenAPI 3.1 incluye esquemas de respuesta (antes sólo bodies) | Generación del cliente, Swagger UI |
| Composición por request | `ExecutePlan`, `ExecuteRollback`, `PreviewImpact`, `UndoApplied` y `RollbackRunner` se construyen en el endpoint con `resolver.Get(Connection.ProviderId)` | API; corrige DI roto y selección incorrecta de motor |
| `CopyWebDistToWwwroot` | Target MSBuild copia `RewindDB.Web/dist/**` a `RewindDB.Api/wwwroot/` si existe | `UseStaticFiles` + `MapFallbackToFile("index.html")` |
| `/api/{**path}` → 404 | Evita que rutas API desconocidas caigan en la SPA | Host API |

### Fase 2 — implementada (paquete reutilizable)

**Archivos tocados:** `packages/db-connection-panel/` (nuevo: `package.json`, `package-lock.json`, `tsconfig.json`, `tsconfig.build.json`, `vitest.config.ts`, `README.md`, `.storybook/`, `scripts/copy-styles.mjs`, `src/{types.ts,schema.ts,validate.ts,ConnectionPanel.tsx,ConnectionField.tsx,index.ts,styles.css,ConnectionPanel.test.tsx,ConnectionPanel.stories.tsx,test/setup.ts}`), `src/RewindDB.Web/package.json`, `App.tsx`, `App.test.tsx`, `styles.css`, `vite.config.ts`, `.github/workflows/ci.yml`, `.gitignore`, `docs/use-cases/UC-03-gui-react-spa.md`.

| Contrato | Definición | Consumidor |
| --- | --- | --- |
| `EngineOption` / `ConnectionValue` | Tipos estructurales; `ConnectionValue` tiene índice abierto para campos propios, sin dependencia de `RewindDB.Domain` ni DTOs | `ConnectionPanel`, SPA, otros proyectos |
| `ConnectionField` / `defaultConnectionFields` | Esquema: `text`/`number`/`select`, `required`, `min`/`max`, `options`, `helpText` | `ConnectionPanel`, `validateConnection` |
| `ConnectionPanelProps` | `engines`, `value`, `onChange`, `onSubmit?`, `errors?`, `disabled?`, `loading?`, `fields?`, `submitLabel?`, `title?`, `className?`, `id?`, `labels?` | SPA, Storybook, otros proyectos |
| `ConnectionFieldView` | Campo controlado y accesible (`aria-invalid`, `aria-describedby`, `role="alert"`) | `ConnectionPanel`; reutilizable por separado |
| `validateConnection` | Función pura: motor válido, requeridos y números en rango; mensajes de `PanelLabels` | `ConnectionPanel`; cualquier framework |
| `defaultLabels` / `labels` | Español por defecto; sobreescribible para i18n del consumidor | `ConnectionPanel` |
| `@rewinddb/db-connection-panel/styles.css` | CSS opcional con variables `--db-panel-*`; temable sin editar el paquete | Consumidor |
| `exports` / `files` | Subpaths `.` y `./styles.css`; el tarball publicable incluye `dist/` + `README.md` | `npm pack`, otros proyectos |

**Decisiones de reuso:** React y React DOM son *peer dependencies* (`^18 || ^19`); el paquete no hace `fetch`, no guarda secretos y no incluye campo de contraseña. La SPA lo consume por `file:../../packages/db-connection-panel` y declara `resolve.dedupe: ['react','react-dom']` para evitar dos copias de React (error de hooks detectado y corregido). CI: Puerta 2a construye y documenta el paquete antes de la 2b de la SPA.

**Verificación:** 8 tests Vitest; `npm run build` genera JS + `.d.ts` + CSS; `npm pack --dry-run` → 27 archivos / 10.2 kB; Storybook compila con 7 historias (incluye `OtroProyecto`); SPA: 2 tests y build OK.

### Fase 3 — implementada (Issue #18, rama `feat/gui-react-spa`)

**Archivos tocados:** `src/RewindDB.Infrastructure/Security/AllowedPathPolicy.cs` (nuevo), `src/RewindDB.Infrastructure/Sources/SourceProviderFactory.cs` (nuevo), `src/RewindDB.Domain/Entities/Trial.cs`, `src/RewindDB.Application/Services/TrialService.cs`, `src/RewindDB.Api/{Program.cs,Dtos.cs,TrialExpiryWorker.cs,appsettings.json,Endpoints/ApiEndpoints.cs}`, `src/RewindDB.Cli/Program.cs`, `Messages.resx`/`Messages.en.resx`, `src/RewindDB.Web/{openapi/v1.json,src/api/schema.d.ts,src/api/client.ts,src/api/client.test.ts}`, `tests/RewindDB.Tests/Phase3Tests.cs` (nuevo), `docs/use-cases/UC-03-gui-react-spa.md`.

| Contrato / endpoint | Definición | Consumidor |
| --- | --- | --- |
| `AllowedPathPolicy` | Raíces de `RewindDB:AllowedRoots` (default CWD + temporal, con aviso en logs); `Canonicalize` + prefijo de directorio, insensible a mayúsculas en Windows; `Require(path, ".sql")` | `/api/scripts/content`, `/api/sources/materialize` |
| `SourceProviderOptions` / `SourceProviderFactory` | Opciones estructurales (`owner`, `repository`, `baseRef`, `project`, `host`, `path`, `organization`), **sin tokens**; ids canónicos y alias de la CLI | API, CLI (fábrica compartida) |
| `GET /api/scripts/content?path=…` → `ScriptContentDto` | 200 con ruta canónica y contenido; 400 fuera de raíz o extensión no `.sql`; 404 inexistente | Editor de la SPA (Fase 4) |
| `POST /api/sources/changes` → `SourceChangesDto` | Conjuntos con id/nombre/origen y cambios (`path`, `content`, `kind`, `origin`); 400 si falla el proveedor | Selector de origen |
| `POST /api/sources/materialize` → `MaterializedScriptsDto` | Materializa con `SourceChangeMaterializer` en carpeta permitida; devuelve `count` y `scripts[{path,origin}]` | Carga de plan desde origen |
| `GET /api/profiles` → `ProfileDto[]`, `GET /api/projects` → `ProjectDto[]` | Catálogo desde `IProjectRepository` (`JsonProjectRepository` en `%AppData%\RewindDB`), sin contraseñas | SPA |
| `POST /api/trials/{id}/heartbeat` → `TrialStatusDto` | `TrialService.Touch(id)`; 200 `active`, 404 si no existe o está cerrado | SPA (Fase 4) |
| `Trial.LastActivityAt` / `Touch(at)` | Inicializado en `StartedAt`; actualizado en `BeginAsync` (implícito), `ExecuteAsync` y heartbeat | `TrialService` |
| `TrialService.ExpireIdleAsync(TimeSpan, CancellationToken)` | Revierte + disposa + elimina del `TrialRegistry` los trials `Open` inactivos; reporta `Trial_Expired`; devuelve el número expirado | `TrialExpiryWorker` |
| `TrialExpiryWorker` | `BackgroundService` con `PeriodicTimer`: `RewindDB:TrialSweepSeconds` (30) y `RewindDB:TrialIdleMinutes` (5); `beforeunload` no es red de seguridad | Host API |
| Clave i18n `Trial_Expired` | "Prueba expirada por inactividad y revertida" / "Trial expired due to inactivity and rolled back" | Reporter de trials |

**Notas:** los endpoints previos (`/api/plans`, `/api/apply`, …) conservan su contrato: la política de rutas se aplica sólo a las operaciones nuevas de archivos (limitación conocida hasta su adopción general). `SourceProviderFactory` sustituye el `switch` duplicado de la CLI. `SourceOptionsDto` nunca incluye tokens: el gateway los lee del entorno del servidor, igual que antes.

**Verificación:** `dotnet build` 0/0; `dotnet test` **61/61** (45 previos + 16 nuevos); paridad **76 claves**; `npm test` 5/5 y `npm run build` OK; OpenAPI 3.1 y `schema.d.ts` regenerados. Smoke HTTP: contenido dentro/fuera de raíz 200/400, `/api/sources/changes` con git local y sin red → 200, perfiles/proyectos 200, heartbeat 200 y 404 tras expiración forzada (`TrialSweepSeconds=1`, `TrialIdleMinutes=0`, worker registró el rollback).

### Fase 4 — implementada (Issue #19, rama `feat/gui-react-spa`)

**Archivos tocados:** `src/RewindDB.Api/Dtos.cs` (`EngineDto.Keywords`), `Endpoints/ApiEndpoints.cs` (`ToDto`), `src/RewindDB.Web/{openapi/v1.json,src/api/schema.d.ts,src/api/client.ts,src/App.tsx,src/App.test.tsx,src/styles.css,package.json,package-lock.json,vite.config.ts,README.md}` y nuevos `src/{state/appState.ts,hooks/useAsync.ts,test/mockApi.ts}` y `src/components/{SourcePanel,PlanPanel,SqlEditor,MonacoView,monacoSetup,PreviewPanel,ExecutionPanel,AiPanel,TrialPanel,ResultsPanel,ConnectionFields}.tsx` (+ `TrialPanel.test.tsx`).

| Contrato | Definición | Consumidor |
| --- | --- | --- |
| `EngineDto.Keywords: IReadOnlyList<string>` | Aditivo; viene de `IDbProvider.Keywords` (mismo origen que Avalonia) | `SqlEditor` (resaltado SQL), OpenAPI/`schema.d.ts` |
| `AppState` / `appReducer` / `steps` | Estado único: paso, carpetas, plan, script activo y contenidos; 6 acciones | `App` (`useReducer`); sin lógica de dominio en el cliente |
| `useAsync<T, A>` | `{ data, loading, error, run, setData }`; descarta respuestas tardías con un contador de generación | Todas las pantallas; `errorMessage` deriva `ApiError.message` |
| `connectionFromValue` / `connectionFromProfile` / `isApiErrorStatus` | Adaptadores del valor del panel reutilizable al `ConnectionDto` (sin password) | `App`, `TrialPanel`, detección de 404 |
| `SourcePanelProps` | `sources`, `onFolder(folder)`; construye `SourceOptions` con campos no vacíos | `api.sourceChanges` / `api.materializeSource` |
| `PlanPanelProps` | `scriptsFolder`, `rollbackFolder`, `plan`, `selectedPath`, `onFolders`, `onPlan`, `onSelect` | `api.plans`; lista con `order` y `selected` |
| `SqlEditorProps` | `value`, `original?`, `keywords?`, `onChange?`, `label?`; diff y minimapa en Monaco, `textarea` accesible en `VITEST` | Paso Editor; carga diferida (`MonacoView`) |
| `PreviewPanelProps` / `ExecutionContext` | `connection`, `scriptsFolder`, `rollbackFolder` | `/api/preview`, `/api/apply`, `/api/rollback`, `/api/undo` |
| `ExecutionPanel` (interno) | Confirmación en dos pasos; opciones `ExecutionOptionsDto` | Ninguna escritura sin confirmación explícita |
| `AiPanelProps` | `scriptPath`, `providerId`, `onInsert?`; sugerencia en `textarea` de sólo lectura | `/api/rollback-suggest`; nunca llama a `apply`/`trial` |
| `TrialPanelProps` | `connection`, `script`, `providerId`, `heartbeatMs?` (60 s en producción) | `/api/trials*`; heartbeat si la pestaña está visible; 404 cierra y avisa `Trial_Expired` |
| `ConnectionFieldsProps` | `engines`, `profiles`, `projects`, `value`, `onChange`, `onProject?` | Envuelve `@rewinddb/db-connection-panel`; sin password |

**Decisiones técnicas:** Monaco se sirve desde el bundle (`loader.config({ monaco })` + worker de Vite), **sin CDN**, para funcionar sin red; versión fijada en `monaco-editor@0.53.0` porque las superiores arrastraban `dompurify` con aviso alto (`npm audit` → 0 vulnerabilidades). El chunk de Monaco es diferido (2,5 MB sin comprimir, carga al abrir el Editor). El paquete de conexión sigue siendo reutilizable y ajeno a RewindDB.

**Componentes UI afectados:** `SourcePanel`, `PlanPanel`, `ConnectionFields`, `SqlEditor`/`MonacoView`, `PreviewPanel`, `ExecutionPanel`, `AiPanel`, `TrialPanel`, `ResultsPanel`; navegación por 6 pasos en `App`.

**Verificación:** `dotnet build` 0 errores / 0 advertencias; `dotnet test` **61/61**; `npm test` **10/10** (flujo completo, IA sin apply, expiración 404, heartbeat visible/oculto); `npm run build` OK; OpenAPI y `schema.d.ts` regenerados; `npm audit` limpio. Smoke HTTP: `/` nueva SPA 200, `/api/health` ok con 9 motores y 16 keywords, `/api/engines` con keywords, `/api/no-existe` 404, fallback SPA 200. Sin credenciales en el navegador. Avalonia sigue vigente hasta la Fase 6.

### Fase 5 — implementada (Issue #20, rama `feat/gui-react-spa`)

**Archivos tocados:** `.opencode/tools/check_resx_parity.py` (ampliar con `--json-out`; copia en `E:\Damian\Proyectos\Agente`), `.github/workflows/ci.yml` (Puerta 2i18n), `src/RewindDB.Infrastructure/Localization/{Messages.resx,Messages.en.resx,AmbientCultureTextLocalizer.cs}` (nuevo), `src/RewindDB.Api/{Program.cs,RequestCultureMiddleware.cs}` (nuevo), `tests/RewindDB.Tests/RequestCultureTests.cs` (nuevo), `src/RewindDB.Web/src/i18n/` (`I18nProvider.tsx`, JSON generados, test), `src/RewindDB.Web/src/{App.tsx,main.tsx,styles.css,api/client.ts,state/appState.ts,test/*}` y los 9 componentes con literales traducidos.

| Contrato | Definición | Consumidor |
| --- | --- | --- |
| `messages.es.json` / `messages.en.json` | 187 claves generadas desde los `.resx` (únicos textos fuente) | `I18nProvider` |
| `I18nProvider` / `useI18n()` | `culture`, `setCulture`, `t(key, params?)`, `highContrast`, `setHighContrast`; fallback es-AR y valor por defecto fuera del provider | `App`, componentes, tests y Storybook |
| `interpolate` | Sustituye `{nombre}`, `{0}` y `{2:F2}` | `t()` |
| `setApiCulture` | Añade `?culture=es-AR|en` a las peticiones del cliente tipado | Todas las llamadas a la API |
| `AmbientCultureTextLocalizer : ITextLocalizer` | Lee `CultureInfo.CurrentUICulture` en cada `Get`; fallback es-AR | API (en lugar del singleton con cultura fija) |
| `RequestCultureMiddleware` | `?culture=` o `Accept-Language` → `es-AR`/`en`; `DefaultThreadCurrentUICulture` es-AR para workers | Host API; mensajes del `ApiProgressReporter` |
| `steps[].labelKey` | Claves `WebStep*` en vez de texto en `appState.ts` | Navegación de `App` |
| Tema `[data-contrast='high']` | Variables `--bg/--surface/--text/--accent/...` y `--db-panel-*`; persistencia en `localStorage`, Monaco `hc-black` | SPA y paquete de conexión |

**Accesibilidad:** enlace de salto, `:focus-visible`, `aria-live`, `document.documentElement.lang`, `fieldset/legend`, `th scope` y `prefers-reduced-motion`. Los componentes siguen siendo controlados y reutilizables: el proveedor tiene valor por defecto para uso aislado.

**Verificación:** paridad **187 claves**, `npm test` **12/12**, `dotnet test` **64/64** (3 nuevos), `npm run build` OK, `dotnet build` 0/0. Smoke HTTP: `/api/preview?culture=en` y `Accept-Language: en-US` → aviso en inglés, `?culture=es-AR` → español; `/` SPA 200, `/api/no-existe` 404, fallback 200. Sin cambios en casos de uso ni credenciales en el navegador.

### Fase 6 — en progreso (Issue #21, rama `feat/gui-react-spa`)

Sin contratos nuevos: es una fase documental. `docs/PARIDAD_GUI.md` compara los adaptadores `Ui` (Avalonia) y `Web` (SPA) por funcionalidad con evidencia de tests/smoke. Impacto registrado: la SPA cubre y supera rollback/undo, perfiles/proyectos, Monaco (diff/minimap/keywords) y TTL de trials. **Decisión ejecutada (2026-12-06): retirar `RewindDB.Ui`.** Se eliminó el proyecto de `RewindDB.slnx`, la referencia en `RewindDB.Tests.csproj` y `ThemeServiceTests.cs` (2 tests); la SPA queda como único adaptador gráfico. Documentación histórica (UC-01, CHANGELOG, secciones anteriores de este archivo) se conserva como registro. Verificación: `dotnet build` 0/0 y `dotnet test` **62/62**.

### UC-04 — implementado (Issue #22, rama `feat/gui-react-spa`)

**Archivos tocados:** `src/RewindDB.Api/Dtos.cs` (`ScriptListItemDto`, `ScriptListDto`, `ScriptContentWriteDto`; `selectedPaths` en `PlanRequest`/`ApplyRequest`/`PreviewRequest`), `Endpoints/ApiEndpoints.cs` (`ApplySelection`, endpoints de listado/guardado), `src/RewindDB.Web/{openapi/v1.json,src/api/schema.d.ts,src/api/client.ts,src/App.tsx,src/App.test.tsx,src/styles.css}`, nuevos `src/components/{LocalFolderPanel,HistoryPanel,CommandPalette,ResizeHandle}.tsx`, `src/state/{appState,history}.ts`, `src/test/mockApi.ts` y los `.resx` (229 claves).

| Contrato | Definición | Consumidor |
| --- | --- | --- |
| `GET /api/scripts/list?folder=` → `ScriptListDto` | Ruta canónica, raíces permitidas y `.sql` con `path`, `name`, `rollbackPath`, `selected`, `order` | `LocalFolderPanel` |
| `PUT /api/scripts/content` → `ScriptContentDto` | Guarda un `.sql` vía `IScriptRepository.SaveAsync`; 400 fuera de raíz, 404 inexistente | Editor Monaco (`Ctrl+S`) |
| `PUT /api/scripts/rollback` → `ScriptContentDto` | `CreateRollbackAsync` genera/actualiza `*_VOLVER.sql` | Borrador de IA |
| `selectedPaths` | Filtra `ScriptGroup` por rutas canónicas (`ApplySelection`) antes de `BuildExecutionPlan` | `/api/plans`, `/api/apply`, `/api/preview` |
| `AppState` (sin `step`) | Añade `selectedPaths`; fuente única de la selección y carpetas | Workbench/IDE |
| `HistoryEntry` / `history.ts` | Historial en `localStorage` (`rewinddb.history`), sin secretos; "Repetir" restaura configuración | `HistoryPanel`, barra de estado |
| `ResizeHandle` | Separador redimensionable con arrastre y flechas (`aria-valuenow`) | Barra lateral y panel inferior |
| `CommandPalette` | Paleta `Ctrl+Shift+P` con acciones (idioma, contraste, guardar, paneles, manual) | Shell tipo IDE |
| `Icon` / `panels[].icon` | Íconos SVG con stroke consistente; barra de actividad sin números, tooltip y `aria-label` por panel | Activity bar, cabecera, barra de estado |
| `ManualDialog` | Manual integrado (seguridad, flujo, reversibilidad y atajos); `Esc` cierra | Cabecera, barra de actividad y paleta |
| `Panel` (fuera de `App`) | Panel colapsable con `aria-expanded`; evitar remontados que pierden estado local | Todos los paneles |

**Decisiones:** el usuario precisó que la herramienta debe sentirse como VS Code: aprovechamiento del espacio, paneles colapsables y redimensionables, barra de actividad, barra de estado, paleta de comandos y consola de pruebas SQL con filas/errores sobre cualquier motor. El backend sigue hexagonal: los endpoints son aditivos y reutilizan `IScriptRepository` + `AllowedPathPolicy`; el navegador nunca lee el sistema de archivos directamente.

**Verificación:** paridad **249 claves**, `npm test` **19/19**, `npm run build` OK, `dotnet build` 0/0, `dotnet test` **62/62**. Smoke HTTP: listado 200/400 dentro/fuera de raíz, guardado de script y rollback 200 con ruta `a_VOLVER.sql`, `selectedPaths=[a.sql]` → count 1 y `[]` → count 0; SPA 200, 404 API y fallback 200. Test de rendimiento estabilizado con `ThrowsAnyAsync<OperationCanceledException>` (TaskCanceledException es derivada).

### UC-05 — implementado (Issue #24, rama `feat/gui-ide-tabs`, desde `main` post PR #23)

**Archivos tocados:** `src/RewindDB.Web/src/App.tsx` (shell por tabs), `src/state/appState.ts` (`selection`, `script|null`), `src/components/{ManualDialog,Icons}.tsx`, `src/styles.css` (capa UC-05), `src/App.test.tsx`, `.resx` + JSON (264 claves), `docs/{GUI_MANUAL,MANUAL_USUARIO}.md`.

| Contrato | Definición | Consumidor |
| --- | --- | --- |
| `sideView` / `bottomTab` | Vista lateral activa y tab inferior real (`execution|trial`), con `tablist/tab/tabpanel` | Shell IDE |
| Vistas ocultas montadas | Las vistas inactivas usan `hidden` para conservar listados y trial | `LocalFolderPanel`, `TrialPanel` |
| Documentos abiertos | `openScripts`, `buffers[path]`, `rollbackDrafts[path]`; cierre pide confirmación si hay cambios | Editor por tabs |
| Scratch | Documento `Borrador SQL` con `SELECT 1;` ejecutable en trial sin archivo | Primera prueba |
| Presets `:memory:` | SQLite/DuckDB sin servidor desde Conexión | `ConnectionFields`, consola SQL |
| `ManualDialog` (11 pestañas) | Primera prueba, seguridad, reversibilidad, flujo, GUI, archivos, motores, CLI, API, configuración y fallos | Cabecera, actividad y paleta |

**Decisión:** tabs en lugar de paneles colapsables apilados; backend y casos de uso sin cambios. **Verificación:** `npm test` **22/22**, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 62/62, smoke SPA/health/404/fallback.

### UC-06 — implementado (Issue #25, rama `feat/gui-ide-tabs`)

**Archivos tocados:** `src/RewindDB.Web/src/App.tsx` (señales y barra de acciones), `src/components/{PreviewPanel,ExecutionPanel,TrialPanel}.tsx`, `src/App.test.tsx`, `.resx` + JSON (267 claves).

| Contrato | Definición | Consumidor |
| --- | --- | --- |
| `previewSignal` | Cada incremento ejecuta el análisis una vez | `PreviewPanel` |
| `trialSignal` | Cada incremento abre la transacción si falta y ejecuta el SQL actual | `TrialPanel` |
| `applySignal` | Cada incremento deja `pending='apply'` listo para confirmar | `ExecutionPanel` |
| Barra de acciones del editor | Guardar, Guardar rollback, Analizar impacto, Ejecutar prueba y Aplicar plan… siempre visibles | Editor |

**Decisión:** las acciones principales viven junto al editor; sin carpeta/conexión abren la vista correcta con tooltip explicativo. Apply nunca escribe solo: la señal abre la confirmación existente. **Verificación:** `npm test` **25/25**, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 62/62; smoke SPA/health/404/fallback.

### UC-07 — implementado (Issue #26, rama `feat/gui-ide-tabs`)

Sin contratos nuevos: iconos `save`, `search`, `check`, `close`, `undo` en `Icons.tsx` y clase `action-button` en editor, consola y ejecución. Los nombres accesibles no cambian. Verificación: `npm test` **26/26**, `npm run build` OK.

### UC-08 — implementado (Issue #27, rama `feat/gui-ide-tabs`)

**Archivos tocados:** `src/RewindDB.Web/src/snippets/catalog.ts` (nuevo, 36 snippets), `src/components/SnippetsPanel.tsx` (nuevo), `App.tsx`/`appState.ts`/`Icons.tsx` (vista `snippets`), `styles.css`, tests y `.resx` (277 claves).

| Contrato | Definición | Consumidor |
| --- | --- | --- |
| `Snippet` / `snippetsForEngine(id)` | Catálogo tipado por motor: versión, tablas, columnas, crear+rollback | `SnippetsPanel` |
| Panel *Snippets* | Vista lateral por tabs filtrada por `providerId`; Insertar agrega al buffer, Copiar informa | Editor |

**Verificación:** `npm test` **30/30**, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 62/62; smoke SPA/health/404/fallback.

### UC-09 — implementado (Issue #28, rama `feat/gui-ide-tabs`)

**Archivos tocados:** `src/RewindDB.Api/Endpoints/ApiEndpoints.cs` (endpoints aditivos), `src/RewindDB.Web/openapi/v1.json` + `src/api/schema.d.ts` regenerados, `src/api/client.ts`, `src/components/ConnectionFields.tsx` (gestión), `src/App.tsx` (callbacks al catálogo), `src/styles.css` (dos columnas), tests y `.resx` (298 claves).

| Contrato | Definición | Consumidor |
| --- | --- | --- |
| `POST /api/profiles` · `DELETE /api/profiles/{name}` | Upsert/delete por nombre sobre `IProjectRepository`; valida motor conocido; devuelve la lista | `ConnectionFields` |
| `POST /api/projects` · `DELETE /api/projects/{name}` | Upsert/delete por nombre; exige nombre y carpeta de scripts | `ConnectionFields` |
| Vista *Conexión* | Campos en dos columnas; guardar/usar/eliminar perfiles y proyectos, sin contraseñas | Usuario |

**Verificación:** `npm test` **34/34**, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 62/62; smoke CRUD con `APPDATA` temporal (alta de perfil/proyecto, 400 ante motor inválido, bajas) y SPA/health.

### UC-10 — implementado (Issue #29, rama `feat/gui-ide-tabs`)

**Archivos tocados:** `src/RewindDB.Api/Dtos.cs` (`ScriptBrowseDto`/`ScriptDirectoryDto`), `Endpoints/ApiEndpoints.cs` (browse validado por `AllowedPathPolicy`), OpenAPI/schema regenerados, `src/api/client.ts`, `src/components/LocalFolderPanel.tsx` (árbol + precarga), `src/App.tsx` (`initialFolder`), `src/styles.css`, tests y `.resx` (301 claves).

| Contrato | Definición | Consumidor |
| --- | --- | --- |
| `GET /api/scripts/browse?folder=` | Sin carpeta: raíces permitidas; con carpeta: hijos inmediatos + padre si está permitido; 400 fuera de raíces, 404 si no existe | `LocalFolderPanel` |
| Árbol *Explorar* | Expansión lazy; clic en carpeta carga input y lista `.sql` sin ejecutar | Editor/Plan |

**Verificación:** `npm test` **37/37**, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 62/62; smoke browse (hijos en temporal, 400 en `C:\RewindDB\scripts`) y bundle nuevo.

### UC-11 — implementado (Issue #30, rama `feat/gui-ide-tabs`)

**Archivos tocados:** `src/RewindDB.Infrastructure/Sources/SourceCredentialStore.cs` y `SourceConnectionTester.cs` (nuevos), plumbing de token opcional en los cinco proveedores remotos + `SourceProviderFactory`, `src/RewindDB.Api/{Dtos.cs,Endpoints/ApiEndpoints.cs,Program.cs}`, OpenAPI/schema regenerados, `src/api/client.ts`, `src/components/SourcePanel.tsx` (sección Conexiones), `src/styles.css`, tests (`SourceConnectionTests.cs` nuevo) y `.resx` (310 claves).

| Contrato | Definición | Consumidor |
| --- | --- | --- |
| `SourceCredentialStore` | Tokens sólo en memoria del proceso; prioridad sesión → entorno; estados `session/environment/none` | Fábrica de proveedores, endpoints |
| `GET /api/sources/connections` | Estado por servicio (GitHub/Azure/GitLab/Git local) sin secretos | `SourcePanel` |
| `POST /api/sources/connections/{service}` | Valida contra el servicio; si OK y vino token, lo deja en sesión; detalle + estados | `SourcePanel` |
| `DELETE /api/sources/connections/{service}` | Quita el token de sesión; responde la lista | `SourcePanel` |

**Decisión registrada:** sin OAuth en este paso (apps por servicio = decisión mayor); PAT validado y retenido sólo en el proceso de la API. La CLI no cambia: sin store, los proveedores usan sólo variables de entorno.

**Verificación:** `npm test` **39/39**, `npm run build` OK, `dotnet build` 0/0, `dotnet test` **67/67**; smoke HTTP (token inválido 400 sin guardar, Git local válido, servicio desconocido 400) y bundle nuevo.

### UC-12 — implementado (Issue #32, rama `feat/gui-opciones-origen`)

Sólo presentación en `SourcePanel`: `fieldsBySource` mapea cada origen a sus campos de `SourceOptions` y `toOptions` serializa únicamente los visibles del origen actual. Sin cambios de API/CLI. Verificación: `npm test` **41/41**, `npm run build` OK.

### UC-13 — implementado (Issue #4, rama `feat/azure-rest-client`)

`AzureDevOpsRestClient` (`Infrastructure/Sources/Azure/`) concentra org/PAT (parámetro → entorno), URL base (`dev.azure.com/{org}` o URL directa si la organización ya es una URL) y `Basic base64(":"+pat)`; lo consumen `AzureShelvesetProvider` (con `Accept: application/json`), `AzureGitPullRequestProvider` y `SourceConnectionTester.TestAzure`. Firmas públicas, errores y prioridad de credenciales intactos. Verificación: `dotnet build` 0/0, `dotnet test` **70/70**.

### UC-14 — implementado (Issue #2, rama `feat/ci-puerta-node`)

`.github/workflows/ci.yml` suma la Puerta 2 (Node 24): build+tests de `packages/db-connection-panel` (su `dist` gitignoreado obligaba a buildearlo en CI) y SPA completa (`npm ci/test/build`), antes del build .NET. `Cancelacion_MenosDe100Milisegundos` usa un `CancellingReporter` (cancela al primer script) en vez de un delay fijo de 20 ms que en runners rápidos no llegaba a disparar; presupuesto intacto. Verificación: run de Actions **verde (2m14s)** con las 5 puertas.

### UC-15/16 — implementados (Issues #5 y #1, cola T2–T3)

UC-15: `IntegrationFact` + `IntegrationTests` (`Category=Integration`), Git local real autocontenido y remotos gateados por entorno; CI los excluye. UC-16: auditoría de secretos OK, licencias al día, metadatos de empaquetado (`PackageReadmeFile`, `RepositoryUrl`), `dotnet pack` verificado desde instalación limpia y Release `v0.1.0` en GitHub con el `.nupkg`; push a nuget.org manual del usuario. **Cola T0–T3 completa; sin issues abiertos.**

### UC-17 — implementado (Issue #39, rama `feat/shell-estado-profesional`)

Barra de estado accionable en `App.tsx` (`status-link`: conexión/plan/guardar/reintentar vía `focusPanel`/`saveScript`/`setAttempt`) y preferencias del editor persistidas (`rewinddb.editorPrefs` → props `fontSize`/`wordWrap`/`minimap` en `SqlEditor`/`MonacoView`), con fila `.editor-prefs` sobre el código. Sin cambios de API. Verificación: `npm test` **43/43**, `npm run build` OK, 316 claves `.resx`.

### UC-18 — implementado (Issue #40, rama `feat/probar-conexion`)

`POST /api/connections/test` (`ConnectionDto` → `ConnectionTestResultDto` con `DdlReversible`): abre con `OpenAsync` + `VerifyAsync` vía el `ToProfile` existente —mismo patrón que trials—; la contraseña sigue resolviéndose en el servidor y nunca viaja en el body. En la SPA, `ConnectionFields` pasa `fields` localizados y cablea el submit a la prueba, mostrando reversibilidad DDL o el error del proveedor. Verificación: `npm test` **44/44**, `dotnet test` 71+3 omitidos, smoke SQLite OK / inválido 400, 321 claves `.resx`.

### UC-19 — implementado (Issue #41, rama `feat/archivos-completo`)

`ScriptBrowseDto.Files` (`.sql` inmediatos ordenados) y `PUT /api/scripts/content` que crea si el padre existe/permitido. En la SPA: árbol carpeta+archivo (`browseByPath` cachea dirs+files), `openFile` resuelve el item desde un listado fresco y `App.openLocalScript` fija carpetas/selección sin cerrar tabs; recientes en `localStorage` (5), filtro visual, crear con guarda de duplicado contra la lista vigente y refresco con merge de marcas. Verificación: `npm test` **46/46**, `dotnet test` 71+3, smoke browse/PUT, 328 claves `.resx`.

### UC-20 — implementado (Issue #42, rama `feat/plan-profesional`)

`FolderTree` compartido (raíces + hijos lazy, archivos opcionales) usado por *Archivos locales* y *Plan*; `PlanPanel` suma exploradores por carpeta, selección masiva vía `onSelectPaths` y estadísticas (`WbPlanStats`) calculadas sobre la **selección efectiva** (`selectedPaths` ?? flags del plan —los checkboxes leen lo mismo—); acción `planRefreshed` en el reducer para recalcular tras guardar sin tocar el documento abierto. Verificación: `npm test` **47/47**, build OK, 332 claves `.resx`.

### UC-21 — implementado (Issue #43, rama `feat/editor-profesional`)

`src/utils/formatSql.ts` (protege strings/comentarios vía placeholders; keywords multiword y simples a mayúsculas, cláusulas en su línea). En `App`: `handleScriptChange` compartido, botón Formatear, fila *Guardar como* (guarda de duplicado contra `browse.files`, PUT creador de UC-19, `openScript`), y detección externa con `loadedContentRef` + `externalContent` (foco/30 s; `applyExternalContent` conserva rollback). `monacoSetup` registra un único `CompletionItemProvider` con keywords del motor (`currentKeywords` actualizable) y 5 snippets. Verificación: `npm test` **53/53**, build OK, 338 claves `.resx`.

### UC-22 — implementado (Issue #44, rama `feat/ejecucion-profesional`)

`ExecutionResultDto.Scripts: ScriptResultDto[]` mapeado desde `ExecutionReport.Results` en `ToDto` (aditivo). En la SPA: `apply/rollback/undo` aceptan `AbortSignal`, `ExecutionPanel` aborta con aviso propio (`cancelled`, sin alerta), *Reintentar fallidos* reaplica sólo errores (`rollback:*` excluidos) por la confirmación de apply, y el dry-run es un checkbox real. Verificación: `npm test` **56/56**, `dotnet test` 71+3, smoke SQLite, 347 claves `.resx`.

### UC-23 — implementado (Issue #45, rama `feat/preview-ia-completo`)

`GET /api/ai/status` → `AiStatusDto.Providers[]`: Ollama por sonda a `/api/version` (2 s; detalle = modelo o endpoint), Gemini por `REWINDDB_AI_KEY` (detalle = modelo). En la SPA: exportación CSV del `ImpactReport` en `PreviewPanel` (+ nota `PreviewWarnHint` con warnings) y estado previo en `AiPanel` (sin proveedor → aviso + botón deshabilitado; error de estado → comportamiento anterior). Verificación: `npm test` **58/58**, `dotnet test` 71+3, smoke de estado, 350 claves `.resx`.

### UC-25 — implementado (Issue #47, rama `feat/historial-journal`)

`JournalEntry` + `IDbSession.ListJournalAsync` sobre `RelationalSessionBase` (`JournalListSql` por dialecto con la misma conversión que `JournalReadSql`); `POST /api/journal/list` con el patrón de UC-18. **Fix incluido:** `ExecutePlan` escribía el journal tras `CommitAsync` en una transacción nueva que se perdía al disponer la sesión —la idempotencia entre sesiones no persistía—; ahora el insert precede al commit. En la GUI, `HistoryPanel` suma la sección de servidor (cargar + filtro `WbFilterScripts`) y la columna Resultado muestra éxito/error. Verificación: `npm test` **59/59**, `dotnet test` **73+3**, smoke apply+list, 354 claves `.resx`.

### UC-26 — implementado (Issue #48, rama `feat/origenes-completo`)

Sólo presentación en `SourcePanel`: `FolderTree` para la carpeta de salida, preview de `selectedSet.changes` (`details` + `<pre>` con recorte a 4000) antes de materializar, y presets por origen en `rewinddb.sourceOptions.<id>` (carga al cambiar de origen y al montar; guardado de las opciones visibles vía `toOptions`). Sin cambios de API. Verificación: `npm test` **60/60**, build OK, 357 claves `.resx`.

### UC-24 — implementado (Issue #46, rama `feat/consola-completa`)

`TrialDto` suma `ExpiresAtUtc` calculado en el endpoint desde `LastActivityAt + RewindDB:TrialIdleMinutes` (misma config que `TrialExpiryWorker`). `TrialPanel`: `armCountdown` al abrir, tick de 1 s, `renewCountdown` tras heartbeat OK y cada ejecución OK (espejo del `Touch` del servidor), `sessionHistory` (10) con `executeSql` compartido por botón/señal/repetir y exportación CSV de `result.statements`. Verificación: `npm test` **61/61**, `dotnet test` 73+3, smoke de `expiresAtUtc`, 361 claves `.resx`.

### UC-27 — implementado (Issue #49, rama `feat/snippets-profesional`)

`SnippetsPanel` normaliza catálogo y propios a `PanelSnippet[]` filtrable por texto; propios en `rewinddb.customSnippets` (`{id, engine, title, sql, rollback}`) con alta por formulario (motor por defecto = actual) y borrado por id. Comentarios del catálogo neutralizados a `-- <table>`/`-- <TABLE>`. Sin cambios de API. Verificación: `npm test` **62/62**, build OK, 367 claves `.resx`.

### UC-28 — implementado (Issue #50, rama `feat/ayuda-contextual`)

`HelpButton` compartido cableado al `openManual(section)` existente en 9 paneles (sección nueva `snippets` en `ManualDialog`); onboarding en `App` con pasos derivados (`providerId`, documento/SQL distinto del borrador, `firstTrialDone` vía `onExecuted` de `TrialPanel`) y persistencia `rewinddb.onboardingDone`/`firstTrialDone`; `autoFocus` en el cierre del manual y `aria-live="polite"` en el footer. Verificación: `npm test` **64/64**, build OK, 376 claves `.resx`.

### UC-29 — implementado (Issue #51, rama `feat/pwa-instalable`)

Decisión registrada en la spec (PWA instalable; Tauri diferido, Electron descartado). `public/manifest.webmanifest` + íconos PNG generados con PIL (192/512/maskable), `public/sw.js` (pre-cache `/` + assets, bypass total de `/api/*`, limpieza de cachés viejas), registro en `main.tsx` sólo `PROD`, enlaces en `index.html`. Verificación: `npm test` **67/67**, build OK con assets en `dist`. **Plan de completitud completo (UC-17→UC-29).**

### UC-30 — implementado (Issue #66, rama `feat/rollback-desde-bd`)

Refinamiento UX/UI del flujo «lista de archivos para aplicar» (pedido del usuario tras revisar la simplificada `ApplyDB.py`). Backend: `ObjectCatalog` en Infrastructure (parser `CREATE/ALTER PROCEDURE|FUNCTION|TRIGGER|VIEW`, consulta de catálogo y rollback determinista por motor), entidad `DatabaseObjectDefinition`, DTOs y `POST /api/object-definition` en la API **sin `VerifyAsync`** (sólo lectura, no crea journal); matriz SQL Server/PostgreSQL/Cockroach/MySQL-MariaDB/SQLite, resto `Supported=false`. Frontend: `PlanPanel` con estado por fila y generación/guardado en lote (callbacks a `App`, borradores en `rollbackDrafts`), editor con vista Script|Rollback editable, radios de comparación en 3 modos con `dbInfo` y «Usar original como rollback», `SqlEditor`/`MonacoView` reportan la selección (`onDidChangeCursorSelection`, fallback textarea) y `TrialPanel` ejecuta fragmentos vía `runSelection`; **Ejecutar selección** y **Rollback con selección** recuperados de la PyQt simplificada (allí el diff era script↔rollback y el borrador de rollback no tenía editor en la SPA). Verificación: `npm test` **70/70**, `dotnet test` **87+3** (14 nuevos de catálogo), builds OK, smoke SQLite E2E del endpoint, 398 claves `.resx`, OpenAPI/`schema.d.ts` regenerados.

### UC-31 — implementado (Issue #68, rama `feat/grilla-debug`)

Consola estilo SSMS + debug + planes. Backend: `DbQueryResult` y `IDbSession.QueryWithColumnsAsync` en `RelationalSessionBase` (nombres vía `reader.GetName`), `TrialStatementResult.Columns`/`TrialStatementDto.Columns` aditivos y `TrialService` usando el query tipado para lecturas; `ExplainPlanner` puro + `POST /api/explain` (sin `VerifyAsync`, sólo SELECT/WITH: JSON vía `EXPLAIN (FORMAT JSON)`/`EXPLAIN FORMAT=JSON`, XML vía `SHOWPLAN_XML` con prefijo/sufijo en la misma sesión, texto vía `EXPLAIN QUERY PLAN`; Oracle/Firebird `Supported=false`). Frontend: `ResultsGrid` (encabezados, `#`, NULL, copiar TSV/CSV), `ExecutionPlanView` (árbol recursivo JSON / `<pre>`), depuración en `TrialPanel` con `splitStatements` (literales/comentarios/`GO`, `startLine`), breakpoints accesibles, Paso/Continuar (ejecuta la actual y frena en el siguiente breakpoint)/Detener-descartar sobre el trial, y línea actual en Monaco por `deltaDecorations` (`currentLine` en `SqlEditor`/`MonacoView`). Verificación: `npm test` **79/79**, `dotnet test` **91+3**, builds OK 0 advertencias, smoke SQLite E2E (columnas `['id','nombre']` y plan texto), 412 claves `.resx`.

### UC-32 — implementado (Issue #70, rama `feat/manual-gui-visual`)

Manual GUI guiado (pedido: difícil entender el programa desde cero). `ManualDialog` reordenado como recorrido (first → files → flow → undo → security → gui → snippets → engines/tokens/cli/api/config/trouble; mismos ids para los `HelpButton`), con campos opcionales `steps/tip/image/caption` por sección, navegación Anterior/Siguiente + progreso y diálogo más ancho (920px). Pasos/consejos/captions nuevos desde `.resx` (35 claves, 447 totales). Capturas reales tomadas con Edge headless + CDP (script en temp: carpeta demo `%TEMP%\rewinddb-demo` con 2 scripts + preset SQLite `:memory:`) porque el browser integrado exige ventana visible: `manual-gui/first/files/flow/undo.png` en `src/RewindDB.Web/public/manual/` (click abre tamaño completo) y copia en `docs/manual/` embebida en `GUI_MANUAL.md` §3/§5/§7/§8/§9. Verificación: `npm test` **80/80**, `npm run build` OK con `dist/manual/`, inspección visual del diálogo capturado.

### UC-33 — implementado (Issue #72, rama `fix/sw-cache-manual`)

El usuario no veía los cambios de la GUI: `sw.js` retenía `rewinddb-v1` cache-first incluyendo `/` e `/index.html`, así que tras cada deploy el navegador seguía con el bundle viejo (el manual integrado de UC-32 sí estaba en el bundle nuevo, verificado por grep). Fix: caché `rewinddb-v2`, navegaciones **network-first** con fallback a `/index.html` cacheado, resto cache-first, `/api/*` bypass intacto. Además `MANUAL_USUARIO.md` (sin tocar desde antes de UC-30) quedó actualizado: §6.2 con generar rollbacks desde BD/vista Rollback/diff vs BD/ejecutar selección, §6.4 manual guiado, §7 grilla SSMS + Ver plan + depuración por pasos, §9.1 endpoints `object-definition`/`explain`/`connections/test`/`journal/list`/`ai/status` y trial con columnas, §12 fila «script sin rollback», §13 «447 claves» y receta A renumerada. Verificación: `pwa.test` 3/3 (v2 + navigate), `npm run build` OK con el SW nuevo en `dist`.

### UC-34 — implementado (Issue #74, rama `feat/pages-publicacion`)

Publicación: Pages estaba definido por workflow pero **no habilitado** (GET /pages 404) y el sitio decía v0.1.0/Avalonia/40 tests. Se habilitó con `POST /pages {build_type:workflow}`, se fijó `homepageUrl`, se rediseñó `docs-site` (hero + sección Interfaz con galería de las 5 capturas de UC-32 copiadas a `docs-site/img/`, badges v0.2.0/91 tests, capa Web SPA, estado nuevo) y el README ganó sección Capturas + bullets UC-30/31 + 91 tests. **Protección de `main`** vía API PUT branches/main/protection: `quality-gates` estricto, reviews requeridas=0 (el owner mergea sus PRs), `enforce_admins=true`, force-push/deletes off — verificada por GET. Bump `Version 0.2.0` en `RewindDB.Cli.csproj`, `dotnet pack` OK (nupkg ~149 MB) y GitHub Release v0.2.0 con el paquete adjunto. Pendiente manual del usuario: push a nuget.org con su API key.

### UC-35 + UC-36 — implementado (Issues #76/#77, rama `feat/secuencia-drag-compare`)

UC-35: `BuildExecutionPlan` suma `orderedPaths` (estable, no listados al final en orden de árbol) propagado desde plans/apply/preview y `RollbackRequest.SelectedPaths` opcional (el runner invierte esa secuencia); `PlanPanel` agrupa por carpeta relativa con encabezados, drag & drop HTML5 por fila + botones ↑/↓, orden visible persistido en `localStorage["rewinddb.planOrder"]` y `App.handleReorder` reenvía la selección en ese orden; editor con cuarto modo **Original vs rollback** (original = definición BD vía `dbInfo`, modificado = `effectiveRollback` editable con `handleRollbackChange`, auto-fetch si falta) y `DiffEditor` a 420px. UC-36: `AllowedPathPolicy.DefaultRoots()` = unidades fijas Ready (+cwd/temp; fuera de Windows la raíz del FS) sólo cuando no hay configuración explícita, aviso de arranque nuevo y textos/docs (`ManualFilesTip`, `ManualConfigText`, `GUI_MANUAL` §3, `MANUAL_USUARIO` §6.2/§11) con la advertencia de no exponer la API sin restringir. Verificación: `npm test` **82/82** (reorden→apply en orden, original-vs-rollback), `dotnet test` **92+3**, smoke E2E de browse con roots `C:\ D:\ E:\ F:\` y carpeta profunda legible, capturas recapturadas (plan con columna Orden y grupo Raíz), 453 claves `.resx`.

### UC-37 — implementado (Issue #79, rama `feat/panel-secuencia-trabajo`)

El Plan salió de la barra lateral: `plan` ya no es `SideViewId` y `App` lo renderiza como `.work-panel` en `.main-view` (antes del editor) con encabezado propio (título, conteo `WbSelectedCount`, `HelpButton`, toggle persistido `rewinddb.planOpen`); `focusPanel('plan')` lo despliega y desplaza (con `scrollIntoView?.` defensivo para jsdom). `PlanPanel` suma `showHeading` y el drag pasó de HTML5 `draggable` sobre `<tr>` (no iniciaba en el navegador: checkbox/links/selección lo cancelaban) a **puntero**: `onPointerDown` sólo en el handle, listeners `pointermove/up/cancel` en `window` durante el arrastre, índice de inserción por rects de fila, fila de `drop-line` como indicador y commit con `onReorder` al soltar (arreglo de índice al remover). Resaltados: `row-selected`/`row-open`/`row-unselected`, `order-badge` relleno si ejecuta, chips pill `badge-missing`/`badge-draft`/`rollback-ok` (antes sólo color de texto con variable `--warn` inexistente), banda de grupo y tabla con scroll + thead sticky (`.plan-table-wrap`). Verificación: `npm test` **84/84** (nuevo: drag por puntero persistido + colapso del panel; helper `showSideView('Plan')` ahora usa el botón de actividad), build OK, **drag real con mouse vía CDP** en Edge headless (orden invertido en `localStorage`), capturas recapturadas, 457 claves `.resx`.

### UC-38 — implementado (Issue #85, rama `feat/dockpanel-plan-derecha`, pasos 14+15)

UC-38a: `layout/layoutState.ts` (`DockZone` 7 zonas, `DockPanelState`, `LayoutState v1`, `parse/load/save/withPanelState`, migración `rewinddb.planOpen`) + `DockPanel.tsx` (header ícono/título/badge/extra, pin con `aria-pressed`, colapso a tira con `writing-mode`, auto-ocultar con peek hover/foco que se retrae al salir, `ResizeHandle` en el borde interior). `ResizeHandle` suma `invert` (panel a la derecha) y `onReset` por doble clic. UC-38b: el `.work-panel` superior se reemplazó por `DockPanel panelId="plan" zone="right"` dentro de `.main-columns` (`.main-center` = editor + panel inferior; el dock es columna hermana derecha, 460px por defecto); `App` guarda el layout v1 y `focusPanel('plan')` abre el dock. Lección costosa de layout: estirar Monaco por CSS chocaba contra el `height` inline de `@monaco-editor/react` y contra el alto real disponible (shell = 346px con el inferior abierto); se restauró el alto probado de 420px con scroll de la columna. Verificación: `npm test` **95/95** (layoutState 6 + DockPanel 5 nuevos), build OK, drag real vía CDP con el panel a la derecha, capturas recapturadas, 462 claves `.resx`.

### UC-39a — implementado (Issue #87, rama `feat/taskbar-toggles`, paso 16)

Barra de tareas superior: `layoutState` suma `taskBar: string[]` (defaults `files, sources, plan, snippets, connection, execution, trial, history, palette, manual`; inválida → defaults) y `withTaskBar`. `TaskBar` (`.task-bar`) renderiza botones icono+etiqueta; los de panel llevan `aria-pressed`/`aria-current` y `aria-label` «Mostrar u ocultar: X» (`TaskBarToggle`) para no duplicar nombres con la barra de actividad —esto destrabó 23 tests que buscaban botones por nombre sin ámbito—. En `App`, `togglePanel` alterna Plan (layout), laterales (`sidebarOpen`/`sideView`) e inferior (`bottomOpen`/`bottomTab`); como el estado de cada panel vive en el layout/store y no en el montaje, reaparece tal cual (zona, tamaño, pin) incluso tras recargar. Verificación: `npm test` **100/100** (nuevos: taskBar en layoutState ×2, TaskBar ×2, toggle completo en App), build OK, 464 claves `.resx`.

### UC-39b — implementado (Issue #89, rama `feat/taskbar-personalizar`, paso 17)

`TaskBar` suma modo personalizar (estado local `customizing`): por acceso, botones ‹/› (mover), × (quitar) y drag por puntero con línea de inserción (mismo patrón que `PlanPanel`: `pointermove/up/cancel` en `window`, commit al soltar con ajuste de índice); menú «Agregar acceso» con el catálogo que falta (paneles excepto `editor` + `palette`/`manual`); presets Mínima (`plan, execution, manual`), Trabajo (= `DEFAULT_TASK_BAR`, también es Restablecer) y Completa (todo el catálogo), cableados en `App` vía `withTaskBar`/`setTaskBar`. La lista persiste en `layout.taskBar`; quitar un acceso no toca el panel (su estado vive en el layout). Verificación: `npm test` **101/101** (nuevo test de personalización completa), build OK, captura visual del modo personalizar vía CDP, 475 claves `.resx`.

### UC-40a — implementado (Issue #91, rama `feat/dock-migracion-izq-abajo`, paso 18)

`DockPanel` suma `height/defaultHeight/minHeight/maxHeight/onHeightChange` + `ResizeHandle` horizontal para zonas `bottom*`. Registro único `panels: PanelDefinition[]` en `appState.ts` (zona y tamaños por defecto por panel). Defaults del layout: `left` (280px, abierta, fijada) y `bottom` (220px, abierta, fijada) además del `plan` de UC-38. En `App` se eliminan `sidebarOpen/sidebarWidth/bottomOpen/bottomHeight` como estado suelto (quedan derivados: `sidebarOpen = leftDock.open`, etc.) y `focusPanel`/`togglePanel`/`openBottom` operan vía `updateLeftDock`/`updateBottomDock`. El explorador izquierdo es un `DockPanel zone="left"` con las pestañas adentro (los paneles siguen montados con `hidden`); el inferior, un `DockPanel zone="bottom"` con las tabs Ejecución/Consola. Ajustes que exigió la migración: el dock contenedor ya no es `tabpanel` (rol opt-in `asTabPanel` sólo para el Plan) para no duplicar roles con los tabpanels internos, la tira colapsada es `region`, y el separador se llama «Redimensionar panel …». Verificación: `npm test` **102/102** (nuevo test de persistencia izquierda+inferior), build OK.

### UC-40b — implementado (Issue #93, rama `feat/dock-zonas-medio`, paso 19)

Defaults v1 suman `left-middle` (300px, cerrada), `right-middle` (340px, cerrada) y `bottom-middle` (220px, cerrada). `main-columns` queda [left][left-middle][main-center][right-middle][right]; `main-center` apila editor, `bottom-middle` (Consola) y `bottom` (Ejecución) en ese orden visual. Contenidos: detalle del script abierto en `left-middle` (ruta, rollback, guardado, motor); `PreviewPanel`+`AiPanel` movidos a `right-middle`; `TrialPanel` movido a `bottom-middle` (la tab Consola del inferior abre esa zona). `runPreviewFromEditor`/`runTrialFromEditor`/`runSelection` abren su zona antes de disparar la señal. Bug corregido: `TrialPanel.lastRunSignal` y `PreviewPanel.lastSignal` arrancan en 0 (antes en el valor actual) para no perder la señal si el panel monta tarde —quedó al descubierto al mover los paneles a zonas que nacen cerradas—. Verificación: `npm test` **103/103**, build OK, captura visual del layout completo, 482 claves `.resx`.

### UC-42a — implementado (Issue #95, rama `feat/menu-escritorio`, paso 20)

`MenuBar` (menubar + desplegables `role=menu/menuitem`, separadores) reutiliza el `Command[]` existente de `App` —la misma lista que consume `CommandPalette`— agregando `format` (`formatCurrent`) y `save-as` (enfoca el editor y despliega Guardar como) para ambas superficies. Menús: Archivo (abrir carpeta/guardar/guardar como), Editar (formatear), Ver (paneles + paleta), Ejecutar (preview/prueba/aplicar), Herramientas (idioma/contraste), Ayuda (manual). Teclado: Enter/↓ abre y enfoca el primer ítem, ↑/↓ navega (con wrap), ←/→ salta de menú, Enter ejecuta y cierra, Esc cierra restaurando foco, pointerdown afuera cierra, hover cambia el menú abierto. Verificación: `npm test` **106/106** (MenuBar ×2 + menú Ejecutar en App), build OK, captura visual del desplegable vía CDP, 492 claves `.resx`.

### UC-42b — implementado (Issue #97, rama `feat/menu-atajos`, paso 21)

`MenuBar` suma: `MenuEntry.checked/shortcut`, `mnemonicFor` (primera letra libre, única por ámbito) y `splitMnemonic`/`mnemonicSpan` (la letra va en un `<span class="mnemonic">` subrayado por CSS —no en `<u>` partido— para no romper nombres accesibles ni búsquedas por texto). Handler global `Alt+letra`: sin menú abierto abre el del mnemónico; con menú abierto ejecuta el ítem homónimo; `accessKey` nativo en los botones de menú. En `App`, el menú Ver lleva `checked` según visibilidad real (Plan, Consola en bottom-middle, laterales) y `shortcut` visible (`Ctrl+S` en Guardar, `Ctrl+Shift+P` en paleta, `Alt+n` en paneles). Verificación: `npm test` **107/107**, build OK, captura visual con mnemónicos subrayados vía CDP.

### UC-45e — flotantes integrados (Issue #130, rama `feat/uc45e-flotantes-integrados`)

`dockModel.ts` suma `dockFloatingTabIds(model)` y `withDockTabDocked(v2, tabId)` (cierra del sublayout + abre seleccionada en su grupo por defecto); `withDockModel` y `withDockTabClosed` podan sublayouts vacíos (`pruneEmptySubLayouts`). `DockView` suma: `constrainFloatPanels`, ítem **«Anclar panel»** primero en el menú contextual cuando la pestaña flota (con `autoFocus`; «Desanclar» se oculta en ese caso), doble-clic en header/drag-handle de la flotante vía delegación en la raíz `.dock-area` (resuelve la pestaña por su `flexlayout-tab-{id}`), y retorno de foco a la pestaña seleccionada al cerrar desde el menú. CSS: outlines `:focus-visible` (accent) para tab buttons, botones de tabset/border y splitters. `App` pasa `floatingTabs` derivado del modelo y aplica `withDockTabDocked`. Presets/restablecer ya operaban sobre v2 (UC-45c): se fijó con tests que `presetDockLayoutV2`/`defaultDockLayoutV2` nacen sin `subLayouts`/`borders` y con la barra correcta. Verificación: CDP real (flotar Ejecución → doble clic en drag-handle → re-anclada, `subs=[]` tras la poda) + `DockView.test` con Layout falso para el menú; `npm test` **143/143**.

### UC-45d — gestos finos implementados (Issue #128, rama `feat/uc45d-gestos-vs`)

`dockModel.ts` suma `withDockTabToBorder(v2, tabId, location)` (mueve el nodo JSON de la pestaña a `borders[location]` con `selected:-1`; el editor nunca) y `withDockTabClosed` también limpia borders; `withDockModel` poda borders vacíos al serializar. `DockView` suma menú contextual de pestaña (`onContextMenu`: bordes ×4, flotar vía `Actions.popoutTab(id,'float')`, cerrar; `Esc`/click-afuera lo cierran) y el global del árbol activa `tabEnableFloatIcon`. Verificado por CDP con mouse real: el drop al `edge_rect` crea splits (no borders — limitación del motor en 0.11, igual que `Esc` no cancela drags); el border por menú + drag desde la tira al grupo Editor funciona y persiste, y el flotante re-ancla arrastrando su drag-handle (`subLayouts` vacío). Claves nuevas: `DockToBorderLeft/Right/Top/Bottom`, `DockTabClose` (517 en paridad). `npm test` 140/140.

### UC-45c — render del árbol implementado (Issue #126, rama `feat/uc45c-render-arbol`)

`App` ya no renderiza los seis `DockPanel` contenedores ni el overlay de zonas: el área principal es `components/DockView.tsx` (flexlayout `Layout` + theme `dark.css`) cuya factory pinta por pestaña un `<section role="tabpanel" id="panel-{id}">` con el contenido registrado en `tabSections` (se sumaron `plan`, `detail`, `preview`, `ai`, `trial` y `editor` con su JSX histórico; los contenidos conservan su estado en `App`). El estado de layout es único: `dockState {v2, model}` — `applyDockLayout` reconstruye con `Model.fromJson(json, prev)` y persiste; `handleDockModelChange` guarda cada gesto del motor (splits, arrastres, cierres) vía `withDockModel` (derivando `hiddenTabs`). `focusPanel`/`togglePanel` operan con `withDockTabOpened/Closed` (puras en `dockModel.ts`, con `taskBar` también en v2 y recreación de tabsets con todas sus pestañas por defecto); checks de Ver, barra de tareas y actividad leen presencia en el árbol. Preview/Prueba abren su pestaña antes de incrementar la señal (patrón UC-40b intacto). Tests de App: doble mínimo de `Layout` (jsdom no mide geometría: RO/rects stubeados en `test/setup.ts`) recorriendo el Modelo real; la suite quedó en 137/137 con los tests de layout reescritos a v2. Verificación visual real: drag de la pestaña Plan al centro del grupo Editor → apilada y persistida en `localStorage` (capturas en `uc45c-render/`).

### Fix tema flexlayout (Issue #134, rama `fix/tema-flexlayout`)

Sólo CSS: `.dock-area` remapea las custom props públicas `--flexlayout-color-*` a la paleta de la app (`--surface*`, `--border*`, `--accent`, `--muted`, `--text`) porque el theme `dark.css` del motor es negro puro y peleaba con el resto de la UI (splitters invisibles, tabs apagadas); overrides puntuales para tab seleccionada (subrayado de acento), splitters (visibles, hover de acento), borders y flotantes (borde/sombra). Captura en `docs/use-cases/uc-tema-flexlayout/`.

### UC-47 — theme claro (Issue #140, rama `feat/tema-claro`)

`I18nProvider` expone `theme: 'dark'|'light'|'high'` + `setTheme` (persistencia `rewinddb.theme`; migración desde `rewinddb.contrast`; `highContrast`/`setHighContrast` derivados por compatibilidad) y marca `<html data-theme>` (+ `data-contrast="high"` sólo en high). La paleta clara vive en `:root[data-theme='light']` sobre las variables del sistema (mismo lugar que el sistema visual moderno), así que árbol flexlayout, panel de conexión y chrome se aclaran sin reglas nuevas por componente; Monaco elige `vs`/`vs-dark`/`hc-black` según el theme. UI: select **Tema** en el cluster derecho del menú (reemplaza el checkbox) y comando de paleta que cicla. Claves nuevas: `ThemeDark/Light/High` (`UiTheme` ya existía; 520 en paridad).

### UC-46 — sin cabecera implementada (Issues #124/#132, rama `feat/uc46-sin-cabecera`)

`App` eliminó el `<header className="topbar">` y sus estilos; `MenuBar` suma props `brand?: ReactNode` (primer hijo de la fila, antes de los menús) y `rightSlot?: ReactNode` (último hijo en `.menu-tools` con `margin-left:auto`). La marca viaja como `<h1 className="menu-brand-text">` (se conserva el encabezado de página) y el slot derecho recibe el bloque `.preferences` intacto (paleta/manual/idioma/contraste, mismas etiquetas y handlers). `npm test` 144/144; captura en `uc46-cabecera/`.

### UC-46 — registrada (tras UC-45e, Issue #124)

Sólo registro (`docs/use-cases/UC-46-sin-cabecera.md`): al terminar UC-45, `App` eliminará el `<header className="topbar">` (título + `.preferences`) y `MenuBar` sumará slots `brand` (marca `RewindDB` al principio) y `rightSlot` (paleta, manual, idioma y alto contraste al final derecho), ganando una fila de espacio útil sin cambiar etiquetas accesibles ni comportamiento.

### UC-45b — modelo v2 implementado (Issue #122, rama `feat/uc45b-modelo-v2`)

Nuevo `src/layout/dockModel.ts` (puro, sin render): registro `DOCK_TABS` (files, sources, snippets, connection, history, detail, editor, preview, ai, trial, execution, plan) y `DockLayoutV2 {version:2, model: IJsonModel, hiddenTabs}` persistido en `rewinddb.layout.v2`. `layoutV1ToDockV2` traduce el layout v1 al árbol flexlayout: contenedores abiertos → tabsets en fila por zona (pesos = anchos v1), centro como fila anidada vertical (editor + abajo-medio + abajo, pesos desde altos), pestañas movibles UC-41b en su `tabGroup`/`tabOrder`, cerrados → `hiddenTabs`, flotantes → `subLayouts[tipo float]` con el rectángulo. `presetDockLayoutV2` convierte presets v1 por la misma vía; `parse/load/saveDockLayoutV2` con defaults seguros y migración automática (v1 intacto como respaldo). Dependencia `flexlayout-react@0.11.2` fijada (import sólo de tipos en este paso). La App sigue pintando con v1 hasta UC-45c. Verificación: `npm test` **140/140** (9 tests nuevos de `dockModel`: estructura 7 zonas, cerrados, grupo movido, flotante, presets, migración y roundtrip).

### UC-45a — spike de motor cerrado (Issue #120, rama `feat/uc45a-spike-docking`)

Sólo documentación (`docs/use-cases/UC-45a-spike-docking.md` + capturas en `uc45a-spike/`): prototipos desechables de **flexlayout-react 0.11.2** y **dockview-react 8.11.1** con las mismas tres pestañas (contador con estado, texto y `SqlEditor`/Monaco reales), conducidos por CDP con mouse real. Resultados: ambos cumplen soltar-en-centro (tab) y soltar-en-borde (split) por gesto y serializan su layout; flexlayout además probó flotante interno arrastrable con el estado del contenido intacto tras centro/borde/flotante (contador en 2) y tiene `borders` para tiras colapsables, mientras dockview no tiene ese concepto y pesó el doble (~103 vs ~51 kB gzip; ambos MIT). **Decisión: flexlayout-react** para UC-45b→e (su JSON es la base natural del layout v2); riesgos aceptados a verificar en UC-45d: gesto de border (G4) y re-dock de flotante por arrastre (G5b) no quedaron probados por gesto en la corrida. El código del spike (pantalla `?spike=`) y las dependencias se descartaron; `npm test` 131/131 confirma la app intacta.

### UC-44a — GATE cerrado con decisión (Issue #107, rama `feat/gate-44a-decision`, paso 26)

Sólo documentación (`docs/use-cases/UC-44a-gate-nativo.md`): comparativa de empaquetado nativo —**Tauri 2** (sidecar .NET self-contained por RID + WebView2; ventana cargando la SPA desde la propia API, mismo origen → el layout v1 en `localStorage` no migra), **Electron** (reconfirmado el descarte de UC-29 por ~150–200 MB frente a una herramienta local), **PWA reforzada** (UC-29 ya instalable; `file_handlers`/`launchQueue` sólo con la PWA instalada, sin ventana propia garantizada)— con recomendación Tauri 2 + PWA permanente. **Sin cambios de código ni contratos**; el usuario decidió explícitamente **Tauri 2 + PWA** (2026-12-08, registrado en la spec y la issue #107), con lo que el gate se cierra. **Actualización del mismo día:** tras revisar la PWA instalada, el usuario resolvió quedarse con la PWA por ahora y **postergar** UC-44b (aclaró: «lo de Tauri no lo canceles, sólo lo postergamos» — la decisión Tauri 2 + PWA sigue vigente, se ejecuta después de UC-45); el trabajo continúa en **UC-45** (docking real estilo VS sobre un árbol de splits — `docs/PLAN_DOCKING_VS.md`, Issue #116), porque el modelo de slots UC-38→43 no reubica físicamente los paneles al arrastrar y la tira colapsada no es arrastrable.

### UC-43b — implementado (Issue #105, rama `feat/flotantes-foco-zorder`, paso 25)

`LayoutState` suma `floatingOrder: string[]` (atrás→adelante), sanitizado en `parseLayoutState` (sólo ids de panel conocidos, sin duplicados; layout de UC-43a → `[]`). Funciones puras: `bringFloatingToFront` (misma referencia si ya está al frente), `removeFromFloatingOrder`, `withFloatingOrder`; `layoutWithPreset` lo vacía. `DockPanel` suma `zIndex?`, `floatingActive?` y `onBringToFront?`: en modo flotante aplica el z-index inline (base CSS 35), `pointerdown` en captura o foco dentro invocan `onBringToFront`, `.dock-floating-active` marca la ventana al frente, y `onDoubleClick` del título ancla (`DockRedockHint`). En `App`, `setPanelFloating(panelId, rect)` centraliza: flotar = guardar rectángulo + `bringFloatingToFront`; anclar = quitar rectángulo + `removeFromFloatingOrder`; `floatingZIndex(panelId)` = 35+índice (35 si no está en el orden —migración—) y `topFloatingId` para la marca activa, cableados en los 6 contenedores junto a `floating`. Clave nueva: `DockRedockHint` (512 en paridad). Verificación: `npm test` **131/131** (layoutState 16, DockPanel 12, App +1 con dos flotantes y doble clic), build OK, z-order verificado vía CDP (Plan z=36 activo sobre Ejecución z=35).

### UC-43a — implementado (Issue #103, rama `feat/paneles-flotantes`, paso 24)

`DockPanelState` suma `floating?: FloatingRect` (`{x,y,width,height}`), validado en `parseLayoutState` (inválido → se descarta el campo). `DockPanel` suma `floating` + `onFloatingChange(rect | null)`: botón de header desanclar/anclar (`aria-pressed`, íconos `float`/`dock`, claves `DockFloat`/`DockDock`); modo flotante con la raíz en `position: fixed` (`.dock-floating`, z-index 35, bajo el overlay de zonas 60), separadores de borde suprimidos y tira colapsada también flotante; mover por el título y redimensionar por la esquina (`.dock-float-resize`) con rectángulo vivo en estado local y commit al soltar (mínimos 260×180, acotado al viewport). El rectángulo flotante no sobrescribe `width`/`height` dockeados: al anclar vuelve la zona anterior sin remontar. `App` cablea los 6 contenedores (`plan`/`left`/`bottom` y las tres zonas medio) con sus `update*Dock({ floating })`; los presets de UC-41b no definen `floating` (anclan). Verificación: `npm test` **125/125** (DockPanel 9, layoutState +2, App +1 flotante con persistencia), build OK, 511 claves `.resx`, ventana flotante del Plan verificada visualmente vía CDP.

### UC-41b — implementado (Issue #101, rama `feat/layout-presets-pestanas`, paso 23)

`LayoutState` suma `tabOrder: string[]` y `tabGroup: Record<tabId, 'left'|'bottom'>` para las pestañas lógicas (`files`, `sources`, `snippets`, `connection`, `history`, `execution`); `parseLayoutState` los sanitiza con defaults (layout v1 anterior sin los campos carga igual) y garantiza que ningún grupo quede vacío. Funciones puras: `moveTabToGroup` (al final del otro grupo; última pestaña del grupo = no-op), `reorderTabInGroup`, `withTabState`, `tabsOfGroup`, `LAYOUT_PRESETS` + `layoutWithPreset` (fija los 6 paneles, pestañas a defaults, conserva `taskBar`) y `resetLayoutState`. En `App`, los contenidos viven en `tabSections[tabId]` y cada contenedor renderiza las pestañas de su grupo (`explorerTabs`/`bottomTabs`, activa = preferida si sigue en el grupo); el drag de pestaña (`data-tab-id`, umbral 4px) y Alt+←/→ reordenan, el botón ↗ abre `DockDropOverlay` en modo pestaña (`disabledZones`: sólo las zonas actuales de ambos contenedores) y `moveTabBetweenGroups` asigna y activa en destino. `focusPanel`/`togglePanel`/checks de Ver/barra de tareas/activity resuelven el grupo actual vía `tabGroupOf`/`isTabVisible`. Comandos nuevos `preset-sequence|writing|execution` y `reset-layout` (confirmación) en la misma fuente `Command[]` (menú Ver + paleta). Claves nuevas: `LayoutPresetSequence/Writing/Execution`, `LayoutReset`, `LayoutResetConfirm`, `TabMoveToZone`, `TabDragHint`, `TabGroupEmpty` (509 en paridad). Verificación: `npm test` **118/118** (layoutState 12 + 6 nuevos en App), build OK, menú Ver con presets verificado visualmente vía CDP.

### UC-41a — implementado (Issue #99, rama `feat/dock-drag-zonas`, paso 22)

`DockPanel` suma `onZoneChange`/`onDragStateChange`: el arrastre por puntero desde el título del header (umbral de 4px, listeners en `window`, `elementFromPoint` sobre `[data-zone]`, `Esc` cancela) avisa al shell, que monta `DockDropOverlay` (7 zonas, `center` deshabilitada, origen marcada con clase `current`). `App.movePanelToZone(panelId, zone)` persiste la zona en el layout v1 vía `withPanelState` con el tamaño por defecto del registro de destino (vertical → `defaultWidth`, inferior → `defaultHeight`) y `open: true`; el contenido no se remonta porque el estado vive en `App`/`layoutState`. Claves nuevas: `DockDragHint`, `DockZoneLeft/LeftMiddle/Center/RightMiddle/Right/BottomMiddle/Bottom`, `DockDropHere` (501 en paridad). Verificación: `npm test` **108/108** (arrastre Plan → `left` con persistencia), build OK, overlay verificado visualmente vía CDP.

**Notas:** `ConnectionDto` sigue sin password (secretos por entorno del servidor). `ApiProgressReporter` sigue siendo singleton, con riesgo de mezclar mensajes entre requests concurrentes: se documenta como limitación conocida para el uso local monousuario. El resumen de la API formatea segundos con la cultura del host (`0,00s`), a diferencia del localizer de CLI.

**Verificación:** `npm test` 2/2; `npm run build` OK; `dotnet build RewindDB.slnx` 0 errores / 0 advertencias; `dotnet test` 45/45. Smoke HTTP: `GET /` → SPA, `GET /api/health` → `{"status":"ok","engines":9,"sources":6}`, `POST /api/plans` y `/api/apply` (dry-run) → 200, `/api/no-existe` → 404, `/ruta/cliente` → fallback SPA.

## Convención de actualización

Al cerrar una unidad de trabajo, agregar aquí: contratos nuevos/cambiados, entidades, handlers/casos de uso, endpoints, claves de localización y componentes UI afectados. Mantener las tablas anteriores vigentes.
