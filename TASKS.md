# TASKS.md — Plan de trabajo RewindDB v1

Última actualización: 2026-12-07

Convención: **Backlog → En Progreso → Completadas**. Un ítem sólo pasa a "En Progreso" cuando tiene caso de uso en `docs/use-cases/` y rama asignada (si se aisló).

---

## Etapa 0 — Evaluación arquitectónica

- [x] Evaluar si la arquitectura por defecto aplica → se evaluó **no aplicar React**; arquitectura vigente (Clean + Hexagonal) es adecuada y se mantiene. El 2026-12-04 el usuario pidió reabrir la decisión de UI y aprobó React para la GUI (UC-03); el backend no cambia. Registrado en `AGENT.md`.

## Etapa 1 — Verificación y herramientas

- [x] Verificar `gh`: v2.106.0, autenticado (`DamianGuidone`, scopes `repo`, `workflow`). 7 issues abiertos, sin duplicados.
- [x] Verificar toolchain: .NET 10.0.402 / 8.0.416, Python 3.14.
- [x] Verificar/crear documentos vivos: `AGENT.md`, `TASKS.md`, `MIDDLE.md`, `docs/CHANGELOG.md`, `docs/use-cases/`.
- [x] Definir la ruta real de la carpeta central de scripts Python: `E:\Damian\Proyectos\Agente`. `check_resx_parity.py` registrado en `.opencode/tools/` y copiado allí.

## Etapa 2 — Documentación previa

- [x] Plantilla y convención de casos de uso en `docs/use-cases/README.md`.
- [x] `UC-01` para el Issue #7 (GUI real) — [`docs/use-cases/UC-01-gui-real.md`](docs/use-cases/UC-01-gui-real.md), con diagrama de secuencia.
- [x] `UC-02` para el Issue #3 (i18n interna) — [`docs/use-cases/UC-02-i18n-mensajes-internos.md`](docs/use-cases/UC-02-i18n-mensajes-internos.md), con diagrama de secuencia.
- [x] `UC-03` para la GUI web (decisión aprobada por el usuario) — [`docs/use-cases/UC-03-gui-react-spa.md`](docs/use-cases/UC-03-gui-react-spa.md), con diagrama de secuencia y 6 fases.

---

## Etapa 3 — GUI web (UC-03, aprobada 2026-12-04)

Convención: SPA servida por la API; Avalonia convive hasta paridad; `db-connection-panel` como paquete npm con Storybook. Orden:

1. [x] **Fase 1 — Cimientos completada:** `src/RewindDB.Web` (Vite 7/React 19/TS 5.9), cliente tipado desde OpenAPI, Vitest + Testing Library (2 tests), proxy Vite→API, `wwwroot` servido por la API y CI con Node (Puerta 2). Se corrigió además el DI roto de la API: los casos de uso con `IDbProvider` se componen por request y el motor se elige desde `Connection.ProviderId`; los endpoints declaran `.Produces<T>()` para generar esquemas de respuesta.
2. [x] **Fase 2 — Paquete `db-connection-panel` completado:** `packages/db-connection-panel` publicable con `npm pack` (10 kB), 8 tests Vitest, build JS + `.d.ts` + CSS, Storybook con 7 historias (incluye `OtroProyecto` para demostrar reuso) y README con tabla de props. Contratos: `EngineOption`, `ConnectionValue` (estructurales), esquema `ConnectionField`, `validateConnection` puro, etiquetas traducibles y estilos temables. La SPA lo consume por `file:` con `resolve.dedupe`.
3. [x] **Fase 3 — Endpoints lectores y TTL de trials completada:** `GET /api/scripts/content` (sólo `.sql`, `AllowedPathPolicy`), `POST /api/sources/changes` y `/materialize` (`SourceProviderFactory` compartida con la CLI), `GET /api/profiles` y `/api/projects`, heartbeat de trials, `Trial.LastActivityAt`, `ExpireIdleAsync` y `TrialExpiryWorker`. Issue [#18](https://github.com/DamianGuidone/RewindDB/issues/18). Build 0/0, 61/61 tests (16 nuevos), paridad 76 claves, OpenAPI y cliente TS regenerados, smoke HTTP (200/400/404 y expiración forzada).
4. [x] **Fase 4 — Paridad de pantallas completada (Issue #19):** origen (cambios + materialización), plan con carga de contenido, perfiles/proyectos en la conexión, editor Monaco local con diff/minimap y keywords del motor, preview, apply/rollback/undo con confirmación explícita, sugerencia IA sin aplicación automática, trial con heartbeat y expiración, y panel de resultados. `EngineDto.keywords` añadido de forma aditiva; OpenAPI y cliente TS regenerados. `npm test` 10/10, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 61/61, smoke HTTP sin regresiones.
5. [x] **Fase 5 — i18n y accesibilidad completada (Issue #20):** 187 claves `.resx` en paridad convertidas a JSON por el script central `check_resx_parity.py --json-out` (también en CI); `I18nProvider` con idioma es/en en caliente, `setApiCulture` y `AmbientCultureTextLocalizer` + `RequestCultureMiddleware` (?culture=/Accept-Language); texto de la SPA desde `.resx`, alto contraste persistente, foco visible, `aria-live`, `lang`, tema `hc-black` de Monaco. `npm test` 12/12, `dotnet test` 64/64, build 0/0, smoke con cultura en query y cabecera.
6. [x] **Fase 6 — Cortina completada (Issue #21):** matriz en `docs/PARIDAD_GUI.md`; decisión explícita del usuario de **retirar `RewindDB.Ui`**. Commit separado: proyecto eliminado de `RewindDB.slnx`, referencia de tests y `ThemeServiceTests.cs`; documentación activa ajustada e histórica conservada. `dotnet build` 0/0, `dotnet test` **62/62**. Queda registrada la limitación: verificación manual en escritorio/navegador no posible en este entorno.

## Etapa 4 — Workbench / IDE (UC-04, aprobado 2026-12-06)

- [x] **UC-04 completo (Issue #22):** shell tipo IDE con iconos + tooltips (sin números), paneles redimensionables/colapsables, barra de estado con escudo, paleta `Ctrl+Shift+P`, manual integrado y diseño compacto; origen local `GET /api/scripts/list`; selección en plan/preview/apply; guardado de script y rollback; historial, atajos y persistencia. 249 claves `.resx`; `npm test` 19/19, `dotnet test` 62/62, build 0/0 y smoke sin regresiones.

## Etapa 5 — GUI IDE por tabs (UC-05, en progreso)

- [x] **UC-05 completo (Issue #24), rama `feat/gui-ide-tabs`:** shell por tabs (vistas laterales y panel inferior reales), tabs de documentos con buffers por ruta y cierre seguro, scratch ejecutable, presets SQLite/DuckDB `:memory:`, sistema visual UC-05 y manual por tareas (11 pestañas). `npm test` 22/22, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 62/62 y smoke HTTP. Especificación en `docs/use-cases/UC-05-gui-ide-tabs-ux.md`.

## Etapa 6 — Acciones y resultados visibles (UC-06, en progreso)

- [x] **UC-06 completo (Issue #25), rama `feat/gui-ide-tabs`:** barra de acciones siempre visible en el editor (guardar, guardar rollback, analizar impacto, ejecutar prueba y aplicar plan…); señales hacia preview/trial/apply con resultados en la tab correcta; sin prerrequisitos abre Conexión/Archivos. `npm test` 25/25, build OK, .NET 62/62 y smoke sin regresiones.

## Etapa 7 — Botones con iconos (UC-07, en progreso)

- [x] **UC-07 completo (Issue #26), rama `feat/gui-ide-tabs`:** iconos SVG (`save`, `search`, `check`, `close`, `undo`) en editor, consola y ejecución, con clase `action-button`; referencia SSMS sin su estética. `npm test` 26/26 y build OK.

## Etapa 8 — Snippets por motor (UC-08, en progreso)

- [x] **UC-08 completo (Issue #27), rama `feat/gui-ide-tabs`:** catálogo `src/snippets/catalog.ts` (9 motores × 4 snippets: versión, tablas, columnas, crear+rollback) y panel lateral *Snippets* con insertar/copiar. `npm test` 30/30, build OK, .NET 62/62, smoke y 277 claves `.resx`.

## Etapa 9 — Gestión de conexión (UC-09, en progreso)

- [x] **UC-09 completo (Issue #28), rama `feat/gui-ide-tabs`:** alta/baja de perfiles y proyectos desde Conexión (API aditiva + UI), campos en dos columnas y persistencia sin contraseñas en `%AppData%\RewindDB`. `npm test` 34/34, build OK, .NET 62/62, smoke CRUD aislado y 298 claves `.resx`.

## Etapa 10 — Explorador de carpetas (UC-10, en progreso)

- [x] **UC-10 completo (Issue #29), rama `feat/gui-ide-tabs`:** `GET /api/scripts/browse` (hijos inmediatos dentro de raíces permitidas) + árbol *Explorar* en Archivos locales, carpeta persistida precargada y raíces siempre visibles. `npm test` 37/37, build OK, .NET 62/62, smoke browse y 301 claves `.resx`.

## Etapa 11 — Conexiones de orígenes (UC-11, en progreso)

- [x] **UC-11 completo (Issue #30), rama `feat/gui-ide-tabs`:** login por servicio en *Orígenes remotos* — token PAT validado y retenido sólo en memoria del servidor (`SourceCredentialStore` + tester por servicio), estados sin secretos y prueba de repo para Git local. `npm test` 39/39, build OK, .NET 67/67, smoke HTTP y 310 claves `.resx`.

## Etapa 12 — Cierre de la rama GUI (merge pendiente)

- [x] Mergear a `main` el commit `bd6c539` (manual de tokens dentro de la GUI, seguimiento de UC-11) y sincronizar `main` local; borrar `feat/gui-ide-tabs` tras el merge. UC-05 a UC-11 ya entraron a `main` por el PR #31. Hecho vía PR #33 (merge `3237078`); rama eliminada en local y remoto.

## Etapa 13 — Opciones por origen en Orígenes remotos (UC-12, Issue #32)

- [x] Mostrar sólo los campos que usa el origen seleccionado. Sólo presentación (`fieldsBySource` en `SourcePanel` + payload acotado). `npm test` 41/41, build OK. Rama `feat/gui-opciones-origen`; especificación en `docs/use-cases/UC-12-origenes-opciones-por-origen.md`.

## Etapa 14 — Cliente Azure compartido (UC-13, Issue #4)

- [x] Extraer `AzureDevOpsRestClient` e inyectarlo en `AzureShelvesetProvider`, `AzureGitPullRequestProvider` y `SourceConnectionTester`, con tests contra `HttpMessageHandler` falso. `dotnet build` 0/0, `dotnet test` 70/70. Rama `feat/azure-rest-client`; especificación en `docs/use-cases/UC-13-azure-rest-client.md`. Seguimiento en paralelo en los issues #4, #2, #5 y #1 (comentarios de planificación ya cargados).

## Etapa 15 — Puertas de calidad en CI (UC-14, Issue #2)

- [x] Puerta 2 (Node) en CI: build+tests del paquete `db-connection-panel` y `npm ci/test/build` de la SPA, antes del build .NET. Hallazgo: el `dist` gitignoreado del paquete exigía buildearlo en CI; y el test de cancelación pasó a cancelación determinista por reporter (presupuesto 100 ms intacto). Run completo en verde (2m14s). Cola: **T1 ✔**.

## Etapa 16 — Tests de integración opcionales (UC-15, Issue #5)

- [x] `IntegrationFact` (xUnit 2.9: setea `Skip` según entorno) + clase `IntegrationTests` (`Category=Integration`): Git local real autocontenido; GitHub/Azure/GitLab sólo con sus variables completas y timeout de 60 s con mensaje claro. Puerta 4 de CI excluye `Integration`. Sin credenciales: 71 superados + 3 omitidos; filtro integración: 1 superado + 3 omitidos. Cola: **T2 ✔**.

## Etapa 17 — Auditoría y publicación `v0.1.0` (UC-16, Issue #1)

- Gate confirmado por el usuario ("T3", 2026-12-07). Auditoría de secretos OK; licencias actualizadas (fuera Avalonia, versiones reales, aviso Oracle); metadatos del paquete (`PackageReadmeFile`/`RepositoryUrl`); `dotnet pack` + instalación limpia verificadas (`rewind providers` OK). Release `v0.1.0` en GitHub con el `.nupkg` adjunto; push a nuget.org queda manual del usuario (API key). Cola: **T3 ✔** — cola completa T0–T3.

- [ ] Auditoría de secretos en CI/repo, README público con quickstart, verificación de licencias de dependencias, `dotnet pack` del tool y aceptación: `dotnet tool install -g DamianGuidone.RewindDB` + `rewind providers` desde una máquina limpia. **Requiere dos decisiones explícitas:** el repo vuelve a público (hoy privado) y confirmación del usuario antes de publicar. Spec UC-16 antes de cualquier paso de publicación.

## Cola de tareas listas para ejecutar (orden cerrado, 2026-12-07)

Protocolo por tarea (sin excepción): **rama desde `main` actualizado → spec UC commiteada → código → verificación indicada → docs vivas (TASKS/MIDDLE/AGENT/CHANGELOG) → commit + push + PR → merge (merge commit) + sync de `main` + borrar rama → comentario/cierre en GitHub**. Si una verificación falla dos veces seguidas o aparece una decisión no prevista en la cola, se para y se avisa con el diagnóstico antes de seguir.

### T0 — Mergear UC-13 (PR #35, Issue #4 ya cerrado) ✔

- Merge del PR #35 a `main`, `git pull`, borrar `feat/azure-rest-client` (local y remoto). Hecho el 2026-12-07 (merge `2c9fec0`).

### T1 — UC-14 Puerta Node en CI (Issue #2) · rama `feat/ci-puerta-node` ✔

1. Spec UC-14 (audit del `ci.yml` actual: Puertas 1/3/4/5 .NET ya existen; presupuestos ya implementados en `PerformanceTests.cs`: 5.000 scripts < 2 s, plan < 500 ms, 1.000 < 60 s, cancelación < 100 ms).
2. Agregar **Puerta 2 (Node)** al workflow: `actions/setup-node` (Node 24), `npm ci`, `npm test`, `npm run build` en `src/RewindDB.Web`, sin credenciales.
3. Verificación: `gh run watch` del PR en verde (secretos + Node + build `-warnaserror` + funcionales + rendimiento); si un presupuesto de rendimiento se pasa sólo en el runner, documentar el margen aplicado en la spec en vez de relajar el límite en silencio.
4. Docs + cierre del Issue #2 con el link al run verde.

### T2 — UC-15 Tests de integración opcionales (Issue #5) · rama `feat/tests-integracion` ✔

1. Spec UC-15. Confirmar versión de xUnit (mecanismo de skip: `Assert.Skip` en v3).
2. Nueva clase de integración con `[Trait("Category", "Integration")]`: Git local **real** sin red (repo temporal con commit `.sql` vía LibGit2Sharp) que corre siempre que `REWINDDB_GIT_PATH` exista; GitHub/Azure/GitLab sólo `ListAsync` si están completas sus variables de entorno, con skip explícito si falta alguna.
3. CI: Puerta 4 pasa a `--filter "Category!=Performance&Category!=Integration"` para que nunca corran por defecto.
4. Verificación: `dotnet test` sin credenciales en verde con skips visibles; con `REWINDDB_GIT_PATH` al repo temporal el de Git local ejecuta y pasa. Documentar el comando en la spec y `MANUAL_USUARIO` §8.

### T3 — UC-16 Auditoría y publicación `v0.1.0` (Issue #1) · rama `feat/publicacion-v010` ✔

**Gate previo (sin esto no se toca nada):** confirmación explícita del usuario + decisión de volver el repo a público.

1. Spec UC-16. Correr `scripts/audit-secrets.sh` y revisar que no haya secretos en el repo.
2. Contrastar `docs/THIRD_PARTY_LICENSES.md` contra los `PackageReference` directos (todas las `.csproj`); corregir desvíos.
3. README: quickstart final (install tool, `rewind providers`, primera prueba). Capturas/GIF con datos sintéticos: paso manual del usuario (el agente deja los textos y huecos marcados).
4. `dotnet pack` del CLI como tool → instalar desde un feed local en carpeta limpia → `rewind providers` OK.
5. Recién ahí: `gh repo edit --visibility public`, tag `v0.1.0`, `gh release create` con notas desde `docs/CHANGELOG.md`, cerrar Issue #1.

## Etapas 18–30 — Completitud profesional de la GUI (plan § `docs/PLAN_COMPLETITUD_GUI.md`)

Plan de una unidad por interacción (spec UC previa + rama desde `main` + verificación + PR/merge + cierre del issue). Detalle por panel en el documento de plan.

- [x] **Etapa 18 · UC-17 (Issue #39):** shell y barra de estado profesionales —indicadores accionables (conexión/plan/guardar/reintentar) y preferencias de editor persistidas (fuente, ajuste, minimapa). `npm test` 43/43, build OK, 316 claves `.resx`. Rama `feat/shell-estado-profesional`.
- [x] **Etapa 19 · UC-18 (Issue #40):** probar conexión real (`POST /api/connections/test`: `OpenAsync`+`VerifyAsync`, sin password en el body) + advertencia DDL por motor + campos del panel localizados desde la SPA. `npm test` 44/44, `dotnet test` 71+3 omitidos, smoke SQLite OK / inválido 400, 321 claves `.resx`. Rama `feat/probar-conexion`.
- [x] **Etapa 20 · UC-19 (Issue #41):** Archivos locales completo —árbol carpeta+archivo con apertura en el editor, recientes (5), filtro, crear `.sql` (PUT crea si el padre existe) y refresco conservando marcas. `npm test` 46/46, `dotnet test` 71+3, smoke browse/PUT, 328 claves `.resx`. Rama `feat/archivos-completo`.
- [x] **Etapa 21 · UC-20 (Issue #42):** Panel Plan profesional —`FolderTree` compartido en ambas carpetas, selección masiva (todo/ninguno/invertir sobre la selección efectiva), estadísticas y refresco post-guardado (`planRefreshed`). `npm test` 47/47, build OK. Rama `feat/plan-profesional`.
- [x] **Etapa 22 · UC-21 (Issue #43):** Editor profesional —formato SQL propio (protege strings/comentarios), guardar-como con guarda anti-sobrescritura, detección de cambios externos (recarga/borrador con banner) y completado Monaco con keywords del motor + 5 snippets. `npm test` 53/53, build OK, 338 claves `.resx`. Rama `feat/editor-profesional`.
- [x] **Etapa 23 · UC-22 (Issue #44):** Ejecución profesional —`ExecutionResultDto.Scripts` por script, cancelar con `AbortSignal` (aviso sin alerta), *Reintentar fallidos* acotado y checkbox dry-run. `npm test` 56/56, `dotnet test` 71+3, smoke SQLite, 347 claves `.resx`. Rama `feat/ejecucion-profesional`.
- [x] **Etapa 24 · UC-23 (Issue #45):** Preview e IA completos —exportar CSV del impacto, `GET /api/ai/status` (Ollama sonda 2 s + Gemini por `REWINDDB_AI_KEY`) con deshabilitado explicativo en la GUI y nota ante warnings. `npm test` 58/58, `dotnet test` 71+3, smoke de estado, 350 claves `.resx`. Rama `feat/preview-ia-completo`.
- [x] **Etapa 25 · UC-24 (Issue #46):** Consola de pruebas completa —`TrialDto.ExpiresAtUtc` (config `TrialIdleMinutes`) con cuenta regresiva renovable por heartbeat/ejecución, historial de sesión (10) con *Repetir* y exportación CSV. `npm test` 61/61, `dotnet test` 73+3, smoke de `expiresAtUtc`, 361 claves `.resx`. Rama `feat/consola-completa` (tomada tras el Paso 9).
- [x] **Etapa 26 · UC-25 (Issue #47):** Historial y journal del servidor —`ListJournalAsync` + `JournalListSql` por proveedor, `POST /api/journal/list`, vista de servidor filtrable en *Historial* y columna Resultado legible. **Bug corregido:** el journal se escribía tras el commit y no persistía entre sesiones. `npm test` 59/59, `dotnet test` 73+3, 354 claves `.resx`. Rama `feat/historial-journal`. (Paso 9 directo: UC-24 queda pendiente antes de UC-26.)
- [x] **Etapa 27 · UC-26 (Issue #48):** Orígenes completo —explorador de salida (`FolderTree`), preview de archivos/contenido antes de materializar y presets de opciones por origen (`localStorage`). `npm test` 60/60, build OK, 357 claves `.resx`. Rama `feat/origenes-completo`. (Paso 9 directo; UC-24 sigue pendiente antes de UC-28.)
- [x] **Etapa 28 · UC-27 (Issue #49):** Snippets con búsqueda y propios del usuario —filtro por título/SQL, CRUD local por motor en `localStorage` (insertar/copiar/eliminar) y comentarios del catálogo neutros. `npm test` 62/62, build OK, 367 claves `.resx`. Rama `feat/snippets-profesional`.
- [x] **Etapa 29 · UC-28 (Issue #50):** Ayuda contextual por panel (`HelpButton` → manual en su sección, incl. sección nueva *Snippets*), tarjeta de primeros pasos persistida (3 pasos navegables, se completa sola) y a11y (autoFocus en manual, `aria-live` en estado). `npm test` 64/64, build OK, 376 claves `.resx`. Rama `feat/ayuda-contextual`.
- [x] **Etapa 32 · UC-31 (Issue #68):** grilla estilo SSMS (`DbQueryResult` con columnas reales en trial+DTO, `ResultsGrid` con NULL/copiar TSV-CSV), depuración por pasos sobre el trial (breakpoints, Paso, Continuar, Detener; línea actual en Monaco) y planes (`POST /api/explain` sin ejecutar: JSON PG/MySQL/DuckDB, SHOWPLAN_XML SQL Server, texto SQLite). `npm test` 79/79, `dotnet test` 91+3, builds OK 0 advertencias, smoke SQLite, 412 claves `.resx`. Rama `feat/grilla-debug`.
- [x] **Etapa 34 · UC-33 (Issue #72):** caché PWA obsoleta (`rewinddb-v1` cache-first ocultaba los deploys) → `rewinddb-v2` + navegaciones network-first con fallback; y actualización de `MANUAL_USUARIO.md` (flujo UC-30/31/32, endpoints nuevos, 447 claves). Rama `fix/sw-cache-manual`.
- [x] **Etapas 39–40 · UC-38 (Issue #85):** pasos 14+15 —UC-38a `DockPanel` genérico (header/badge/pin/auto-ocultar con peek/resize mouse+teclado) + layout v1 persistido con migración de `rewinddb.planOpen` · UC-38b Plan migrado a la **zona derecha** (460px por defecto, redimensionable, colapsable a tira)—. `npm test` 95/95, build OK, 462 claves `.resx`, drag real verificado. Rama `feat/dockpanel-plan-derecha`.
- [x] **Etapa 41 · UC-39a (Issue #87, paso 16):** barra de tareas superior (`.task-bar`) con accesos toggle a paneles + comandos frecuentes (paleta/manual), `aria-pressed`/activo, lista persistida en el layout v1 —el panel vuelve exactamente como estaba—. `npm test` 100/100, build OK, 464 claves `.resx`. Rama `feat/taskbar-toggles`.
- [x] **Etapa 42 · UC-39b (Issue #89, paso 17):** personalizar la barra —modo personalizar (× quitar, ‹/› mover, drag por puntero, menú Agregar acceso con el catálogo completo), presets Mínima/Trabajo/Completa y Restablecer, todo persistido en el layout v1—. `npm test` 101/101, build OK, 475 claves `.resx`. Rama `feat/taskbar-personalizar`.
- [x] **Etapa 43 · UC-40a (Issue #91, paso 18):** barra lateral izquierda e inferior migrados a `DockPanel` del layout v1 (registro único `panels` con zona/tamaño por defecto en `appState.ts`; adiós `sidebarOpen/Width`, `bottomOpen/Height` sueltos; `DockPanel` suma altura para zonas inferiores). `npm test` 102/102, build OK. Rama `feat/dock-migracion-izq-abajo`.
- [x] **Etapa 44 · UC-40b (Issue #93, paso 19):** zonas medio operativas como `DockPanel`s persistidos —`left-middle` (detalle del script), `right-middle` (Preview/IA junto al editor), `bottom-middle` (Consola sobre Ejecución)—; nacen cerradas y se abren desde la barra de tareas o al ejecutar desde el editor (las señales ya no se pierden al montar tarde). `npm test` 103/103, build OK, 482 claves `.resx`. Rama `feat/dock-zonas-medio`.
- [x] **Etapa 45 · UC-42a (Issue #95, paso 20):** menú principal de escritorio (`MenuBar`: Archivo/Editar/Ver/Ejecutar/Herramientas/Ayuda) invocando la **misma fuente `Command[]`** que la paleta (`format` y `save-as` sumados en ambos), con navegación por teclado (flechas/Enter/Esc/clic afuera) y foco restaurado. `npm test` 106/106, build OK, 492 claves `.resx`. Rama `feat/menu-escritorio`.
- [x] **Etapa 46 · UC-42b (Issue #97, paso 21):** atajos del menú —mnemónicos `Alt+letra` únicos por menú/ítem con subrayado visible (handler global + `accessKey`), checks en Ver según visibilidad real (`checked` + ✓) y atajos visibles (`Ctrl+S`, `Ctrl+Shift+P`, `Alt+1…8`)—. `npm test` 107/107, build OK. Rama `feat/menu-atajos`.
- [x] **Etapa 47 · UC-41a (Issue #99, paso 22):** docking por arrastre —arrastrar el header de un panel (`DockPanel.onZoneChange`) a cualquier zona con overlay de 7 zonas y vista previa (`DockDropOverlay`, centro deshabilitada); el panel cambia de zona en el layout v1 (tamaño por defecto de destino) sin remontar contenido; `Esc` cancela—. `npm test` 108/108, build OK, 501 claves `.resx`. Rama `feat/dock-drag-zonas`.
- [x] **Etapa 48 · UC-41b (Issue #101, paso 23):** presets de layout (Secuencia/Escritura/Ejecución) + restablecer con confirmación, como comandos del menú Ver/paleta; pestañas lógicas (Archivos, Orígenes, Snippets, Conexión, Historial, Ejecución) reordenables por drag o Alt+←/→ y movibles entre el grupo explorador y el inferior con botón ↗ + overlay de zonas (un grupo nunca queda vacío); orden y grupo en el layout v1 con defaults seguros—. `npm test` 118/118, build OK, 509 claves `.resx`. Rama `feat/layout-presets-pestanas`.
- [x] **Etapa 49 · UC-43a (Issue #103, paso 24):** paneles flotantes internos —botón desanclar/anclar en el header del `DockPanel` (íconos `float`/`dock`), mover por el título y redimensionar por la esquina inferior; `DockPanelState.floating` (rectángulo) persistido en el layout v1 con validación al parsear; al anclar vuelve a su zona/tamaño dockeado sin remontar contenido; los presets anclan todo—. `npm test` 125/125, build OK, 511 claves `.resx`. Rama `feat/paneles-flotantes`.
- [x] **Etapa 50 · UC-43b (Issue #105, paso 25):** foco/z-order de flotantes —`floatingOrder` persistido en el layout v1 (sanitizado; migración desde UC-43a)—; puntero o foco dentro de una ventana la trae al frente (z-index 35+orden, marca `.dock-floating-active`) y re-anclar con **doble clic en el título** además del botón, sin remontar contenido ni perder el foco interno—. `npm test` 131/131, build OK, 512 claves `.resx`. Rama `feat/flotantes-foco-zorder`.
- [x] **Etapa 51 · UC-44a (Issue #107, paso 26):** gate cerrado con la **decisión explícita del usuario: Tauri 2 + PWA** (comparativa y recomendación en `docs/use-cases/UC-44a-gate-nativo.md`; Electron reconfirmado como descartado por peso). Sin código de empaquetado en este paso.
- [ ] **Etapa 52 · UC-44b (paso 27): POSTERGADA por decisión del usuario (2026-12-08)** — primero UC-45 (comodidad de la GUI) y después el empaquetado Tauri 2, cuya decisión del gate sigue vigente («lo de Tauri no lo canceles, sólo lo postergamos»). Mientras tanto, PWA.
- [x] **Etapa 53 · UC-45a (Issue #120):** spike de motor de docking cerrado —prototipos desechables con gestos reales por CDP (centro/borde/flotante con Monaco y contador de estado)—; **decisión: flexlayout-react 0.11.2** (gestos G1/G2/G5/G7 probados, ~51 kB gzip MIT vs ~103 kB de dockview; G4 borders y G5b re-dock por arrastre quedan como criterio explícito de UC-45d). El código del spike no se mergea. Spec y evidencia en `docs/use-cases/UC-45a-spike-docking.md` + `uc45a-spike/`.
- [x] **Etapa 54 · UC-45b (Issue #122):** modelo de layout v2 —`dockModel.ts`: registro `DOCK_TABS` (12 pestañas lógicas), `layoutV1ToDockV2` (zonas→tabsets con pesos, centro en columna con inferiores, grupos/orden UC-41b, cerrados→`hiddenTabs`, flotantes v1→`subLayouts` float), `presetDockLayoutV2` y persistencia `rewinddb.layout.v2` con migración automática—; `flexlayout-react@0.11.2` fijado (sólo tipos en este paso). Sin cambios de render. `npm test` 140/140.
- [x] **Etapa 55 · UC-45c (Issue #126):** render del árbol v2 —área FlexLayout (`DockView`) con los 12 contenidos por registro, splits persistidos en `rewinddb.layout.v2`, `withDockTabOpened/Closed` puros, comandos Detalle/IA—; barra de tareas/menú/actividad reapuntados (checks = presencia en el árbol); fuera contenedores fijos, overlay UC-41a y drag propio UC-41b. Verificado en navegador: drag Plan→grupo Editor apilado y persistido. `npm test` 137/137.
- [x] **Etapa 56 · UC-45d (Issue #128):** gestos finos cerrados —menú contextual de pestaña (mover a un borde / flotar / cerrar) con `withDockTabToBorder` puro y poda de borders vacíos; botón flotar visible (`tabEnableFloatIcon`)—; verificado por gesto real: border creado por menú, arrastre **desde la tira** al grupo Editor ✅, flotante re-anclado por arrastre ✅ (`subLayouts` vacío). Limitación del motor registrada: el drop al edge crea splits (no borders) y `Esc` no cancela drags en flexlayout 0.11. `npm test` 140/140.
- [x] **Etapa 57 · UC-45e (Issue #130):** flotantes integrados —`withDockTabDocked` + `dockFloatingTabIds`, menú «Anclar panel» para flotantes y **doble clic en el header flotante** para anclar (delegación en `DockView`), `constrainFloatPanels`, poda de sublayouts vacíos, outlines `:focus-visible` en el árbol y retorno de foco al cerrar—; presets/restablecer sobre v2 verificados (sin flotantes/borders residuales). `npm test` 143/143.
- [x] **Etapa 58 · UC-46 (Issue #124 spec, #132 implementación):** sin cabecera —eliminado `.topbar`; `MenuBar` suma slots `brand` (marca `RewindDB` como `h1` al principio) y `rightSlot` (paleta/manual/idioma/contraste a la derecha)—; una fila más para el trabajo. Manuales actualizados. `npm test` 144/144.
- [x] **Etapa 38 · UC-37 (Issue #79):** panel de secuencia como panel de trabajo en el área principal —sale de la barra lateral, colapsable persistido, tabla con scroll/encabezado fijo—, drag & drop por puntero desde el handle con línea de inserción (verificado con mouse real vía CDP; el `draggable` sobre `<tr>` no funcionaba) y resaltados por estado (seleccionado, abierto, chips con/sin rollback y borrador, badges de orden). `npm test` 84/84, build OK, 457 claves `.resx`. Rama `feat/panel-secuencia-trabajo`.
- [x] **Etapa 37 · UC-36 (Issue #77):** acceso libre al árbol local —sin `AllowedRoots` explícito, las raíces por defecto son las unidades locales fijas (+cwd/temp); con configuración, no se expande nada—. Textos en `.resx` y docs con la advertencia de no exponer a la red sin restringir.
- [x] **Etapa 36 · UC-35 (Issue #76):** panel de secuencia con drag & drop (agrupado por carpetas, ↑/↓ accesibles, orden persistido en `rewinddb.planOrder` y respetado por plan/preview/apply/rollback vía `orderedPaths`) y modo Original vs rollback en el editor dividido (BD izquierda, rollback editable derecha, diff a 420px). `npm test` 82/82, `dotnet test` 92+3, 453 claves `.resx`. Rama `feat/secuencia-drag-compare`.
- [x] **Etapa 35 · UC-34 (Issue #74):** publicación v0.2.0 —Pages habilitado (`build_type=workflow`, homepage del repo) y rediseñado con galería de capturas reales + contenidos a v0.2.0/91 tests (se fue Avalonia), README con capturas, `main` protegida por API (PR obligatorio + `quality-gates`, `enforce_admins`, sin force-push) y GitHub Release v0.2.0 con `.nupkg` (nuget.org sigue manual: API key del usuario). Rama `feat/pages-publicacion`.
- [x] **Etapa 33 · UC-32 (Issue #70):** manual GUI guiado —orden de aprendizaje, pasos numerados y consejos por sección, navegación Anterior/Siguiente con progreso y 5 capturas reales (datos sintéticos, Edge headless+CDP) en la SPA (`public/manual/`) y en `GUI_MANUAL.md` (`docs/manual/`)—. `npm test` 80/80, build OK, 447 claves `.resx`. Rama `feat/manual-gui-visual`.
- [x] **Etapa 30 · UC-29 (Issue #51):** decisión (usuario, 2026-12-07) **PWA instalable** implementada —manifest + íconos 192/512/maskable, `sw.js` (API nunca cacheada, assets cache-first, registro sólo en producción)—. Tauri diferido, Electron descartado (registro en la spec). `npm test` 67/67, build OK. Rama `feat/pwa-instalable`. **Plan de completitud GUI completo (UC-17→UC-29).**
- [x] **Etapa 31 · UC-30 (Issue #66):** rollback autogenerado desde la BD y diff contra el original —Plan accionable por fila/lote (*Generar faltantes*/*Guardar generados*), editor en 3 modos (incl. *Diff vs BD*), vista Rollback editable y ejecutar selección/rollback desde selección (recuperados de la versión simplificada `ApplyDB.py`), `POST /api/object-definition` sólo lectura (SQL Server, PostgreSQL/Cockroach, MySQL/MariaDB, SQLite)—. `npm test` 70/70, `dotnet test` 87+3, builds OK, smoke SQLite, 398 claves `.resx`. Rama `feat/rollback-desde-bd`.

## Backlog (issues abiertos en GitHub)

| Orden | GitHub | Ítem | Milestone | Estado |
| --- | --- | --- | --- | --- |
| 1 | #39 | UC-17 Shell y barra de estado | — | Etapa 18 |
| 2 | #40 | UC-18 Probar conexión real | — | Etapa 19 |
| 3 | #41 | UC-19 Archivos locales completo | — | Etapa 20 |
| 4 | #42 | UC-20 Panel Plan profesional | — | Etapa 21 |
| 5 | #43 | UC-21 Editor profesional | — | Etapa 22 |
| 6 | #44 | UC-22 Ejecución profesional | — | Etapa 23 |
| 7 | #45 | UC-23 Preview e IA completos | — | Etapa 24 |
| 8 | #46 | UC-24 Consola de pruebas completa | — | Etapa 25 |
| 9 | #47 | UC-25 Historial y journal del servidor | — | Etapa 26 |
| 10 | #48 | UC-26 Orígenes completo | — | Etapa 27 |
| 11 | #49 | UC-27 Snippets con búsqueda y propios | — | Etapa 28 |
| 12 | #50 | UC-28 Ayuda contextual y onboarding | — | Etapa 29 |
| 13 | #51 | UC-29 Decisión escritorio/PWA (gate) | — | Etapa 30; requiere OK explícito |
| — | #6 | Ajustar recursos de alto contraste de Avalonia | v0.2.0 - GUI real | Cerrada: GUI retirada en Fase 6 |

## En Progreso

- **PR #31 mergeado:** UC-05 a UC-11 están en `main`. Queda un commit en `feat/gui-ide-tabs` sin mergear (`bd6c539`, manual de tokens en la GUI).
- **Repo privado** (2026-12-07) hasta la publicación `v0.1.0`.
- **Planificación etapas 12–17** cargada arriba (2026-12-07): cierre de rama → opciones por origen → refactor Azure → CI → integración → publicación. Cada etapa arranca con su UC en `docs/use-cases/` + rama nueva desde `main`.
- Verificación manual de la GUI en escritorio: la seguís haciendo vos en el navegador (`:5173`); en este entorno no hay pantalla.

## Completadas (hitos previos, detalle en `docs/COLA_EJECUCION.md`)

- [x] **Issue #3 — Localizar mensajes internos:** UC-02, rama `fix/i18n-mensajes-internos`, build 0/0, 45/45 tests, 75 claves en paridad. `ExecutePlan`/`RollbackRunner` ya estaban localizados (`5e20187`); se terminó `TrialService`/`TrialRegistry` y se cerró el issue. Ver `MIDDLE.md` y `docs/CHANGELOG.md`.
- [x] **Issue #7 — Conectar la GUI real:** UC-01, rama `feat/gui-real`, build 0/0 y 40/40 tests. Ver `MIDDLE.md` y `docs/CHANGELOG.md`.
- [x] Q1 — Impact Preview + Undo (`PreviewImpact`, `UndoApplied`, `CountRewrite`, CLI y API, 4 tests)
- [x] Q2 — IA gratuita (`IRollbackGenerator`, Ollama + Gemini, sanitización, prompt v1, 4 tests)
- [x] Q3 parcial — i18n (es-AR/en), temas Avalonia, 9 motores, 6 orígenes, API OpenAPI 3.1 + Swagger UI
- [x] Q5 parcial — CI con build, 40 tests, presupuestos de rendimiento y auditoría de secretos (`scripts/audit-secrets.sh`)

---

## Próximo ítem

La cola T0–T3 quedó **completa** (publicación `v0.1.0` hecha). Sigue el **plan de completitud GUI** (`docs/PLAN_COMPLETITUD_GUI.md`, Etapas 18–30): la primera unidad es **UC-17 (Issue #39)**, una interacción por unidad, arrancando cuando el usuario lo indique.
