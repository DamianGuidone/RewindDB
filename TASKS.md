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

## Backlog (issues abiertos en GitHub)

| Orden | GitHub | Ítem | Milestone | Estado |
| --- | --- | --- | --- | --- |
| 1 | #1 | Auditoría de secretos y publicación `v0.1.0` | v0.1.0 - Publicación | Backlog |
| 2 | #2 | Puertas de calidad en CI | v0.1.0 - Publicación | Backlog (parcial: CI existe) |
| 4 | #4 | Extraer `AzureDevOpsRestClient` compartido | Backlog | Backlog |
| 5 | #5 | Tests de integración opcionales (`Trait Category=Integration`) | Backlog | Backlog |
| — | #6 | Ajustar recursos de alto contraste de Avalonia | v0.2.0 - GUI real | Cerrada: GUI retirada en Fase 6 |

## En Progreso

- **UC-05 a UC-11 completos** en `feat/gui-ide-tabs`: shell por tabs, documentos, primera prueba, acciones con iconos, snippets por motor, gestión de conexión, explorador de carpetas, conexiones de orígenes y manual autónomo. UC-03/UC-04 ya están en `main`. Siguiente paso: merge de esta rama o backlog #5.
- Verificación manual de la GUI en escritorio (sin pantalla en este entorno); `feat/gui-real` ya fue fusionada en `main` y pusheada.

## Completadas (hitos previos, detalle en `docs/COLA_EJECUCION.md`)

- [x] **Issue #3 — Localizar mensajes internos:** UC-02, rama `fix/i18n-mensajes-internos`, build 0/0, 45/45 tests, 75 claves en paridad. `ExecutePlan`/`RollbackRunner` ya estaban localizados (`5e20187`); se terminó `TrialService`/`TrialRegistry` y se cerró el issue. Ver `MIDDLE.md` y `docs/CHANGELOG.md`.
- [x] **Issue #7 — Conectar la GUI real:** UC-01, rama `feat/gui-real`, build 0/0 y 40/40 tests. Ver `MIDDLE.md` y `docs/CHANGELOG.md`.
- [x] Q1 — Impact Preview + Undo (`PreviewImpact`, `UndoApplied`, `CountRewrite`, CLI y API, 4 tests)
- [x] Q2 — IA gratuita (`IRollbackGenerator`, Ollama + Gemini, sanitización, prompt v1, 4 tests)
- [x] Q3 parcial — i18n (es-AR/en), temas Avalonia, 9 motores, 6 orígenes, API OpenAPI 3.1 + Swagger UI
- [x] Q5 parcial — CI con build, 40 tests, presupuestos de rendimiento y auditoría de secretos (`scripts/audit-secrets.sh`)

---

## Próximo ítem

Prioridad vigente: **merge de `feat/gui-ide-tabs` a `main`** (UC-05 a UC-11 completos). Después, backlog #5. Issue #1 (publicación `v0.1.0`) requiere confirmación explícita antes de publicar.
