# AGENT.md — Estado global del proyecto RewindDB v1

Última actualización: 2026-12-06

- **Repositorio:** https://github.com/DamianGuidone/RewindDB
- **Ruta local:** `E:\Damian\Proyectos\ApplyDB\ApplyDBv1.0.0_Nuevo\v1`
- **Rama:** `feat/gui-react-spa` activa (UC-03, Fases 1 a 5 completadas, sin merge a `main` aún). `main` integrada y pusheada; `feat/gui-real` y `fix/i18n-mensajes-internos` se eliminaron tras sendos merges fast-forward (Issues #7 y #3).
- **Stack:** .NET 10 (`RewindDB.slnx`, 6 proyectos), Vite 7 + React 19 + TypeScript 5.9 + Vitest 5 + Monaco 0.53.0 local (`src/RewindDB.Web`), Storybook 11 + paquete npm `@rewinddb/db-connection-panel` (`packages/`), Node 24, Python 3.14 (scripts), GitHub CLI 2.106.0 autenticado. Avalonia/UI retirado el 2026-12-06 (UC-03 Fase 6).

## Arquitectura vigente

**Clean Architecture + Ports & Adapters (Hexagonal), casos de uso estilo CQRS ligero.** No se propone cambio estructural: para una herramienta multi-motor que corre en CLI, API y GUI sobre un journal local, microservicios/serverless serían sobre-ingeniería y un CQRS con buses no aporta hoy.

```
Domain      Entidades + puertos (IDbProvider, IScriptRepository, IClock, ITextLocalizer, …)
Application UseCases (ExecutePlan, TrialService, PreviewImpact, UndoApplied, SuggestRollback, …)
Infrastructure 9 motores, 6 orígenes, IA (Ollama/Gemini), i18n, persistencia
Cli / Api / Web  Adaptadores de entrega (dotnet tool / Minimal APIs+OpenAPI / Vite+React+TS servida por la API)
```

**Nota (2026-12-06):** la UI es Vite + React + TypeScript servida por la API (UC-03). Avalonia convivió hasta la Fase 6 y fue **retirada por decisión explícita del usuario**; la SPA es el único adaptador de entrega gráfico. `MIDDLE.md` es el mapa de influencias equivalente a hooks/servicios/componentes.

## Decisiones de diseño (no reabrir salvo pedido explícito)

| Decisión | Motivo |
| --- | --- |
| Reescritura limpia en `v1/`, monolito Python original intacto | El archivo es referencia de comportamiento, no código a copiar |
| Cero datos/nombres de cliente; secretos sólo por entorno | Restricción explícita |
| `IDbProvider` + journal `rewinddb_journal` | Multi-motor e idempotencia |
| REST 7.1 con `HttpClient` para Azure | NuGet oficial arrastraba avisos altos/críticos |
| Octokit.NET + LibGit2Sharp | Clientes oficiales sin vulnerabilidades |
| `TrialService` descarta por defecto; confirmación explícita | "Probar y tirar atrás fácil" |
| IA como sugerencia revisable, nunca ejecución automática | Seguridad y trazabilidad |
| ~~Avalonia para GUI~~ → Vite + React + TS, SPA servida por la API (UC-03) | Decisión confirmada el 2026-12-04 (componentes reutilizables, mejor editor y presentación; sin fundamentos de rendimiento en contra). **Retiro confirmado el 2026-12-06** tras matriz de paridad (`docs/PARIDAD_GUI.md`): se eliminó `RewindDB.Ui` en commit separado |
| Monaco local sin CDN (Fase 4) | Diff y minimapa nativos, resaltado con `IDbProvider.Keywords`; CodeMirror no trae minimapa nativo. Se fija `monaco-editor@0.53.0` porque las versiones superiores arrastran `dompurify` con aviso alto (`npm audit` limpio). Chunk diferido, carga al abrir el Editor |
| `.resx` como fuente única (Fase 5) | La SPA genera sus JSON desde los mismos recursos que CLI/API/Avalonia; evita textos duplicados. El localizador ambiental respeta la cultura por request sin tocar los casos de uso |
| Shell tipo IDE + origen local (UC-04) | El usuario quiere una herramienta de desarrollo (VS Code): espacio aprovechado, paneles colapsables/redimensionables, paleta de comandos y pruebas SQL sobre cualquier motor. Los endpoints son aditivos y reutilizan `IScriptRepository`/`AllowedPathPolicy` |
| Tabs en lugar de paneles apilados (UC-05) | Las vistas laterales y el panel inferior se activan por tabs; el estado se conserva oculto. Documentos con buffer propio, scratch y presets `:memory:` bajan la fricción de la primera prueba sin tocar archivos |

Fuente: `docs/COLA_EJECUCION.md` §4 y `docs/MAPEO.md`.

## Estado técnico actual

- **Issue #7 — GUI real:** implementado en `feat/gui-real` sobre el WIP autorizado. Especificado en `docs/use-cases/UC-01-gui-real.md`.
- **Verificación:** `dotnet build RewindDB.slnx` → **0 errores, 0 advertencias**; `dotnet test` → **45/45** (41 funcionales + 4 de rendimiento). Paridad de recursos verificada: 75 claves en ambos `.resx`. Smoke de CLI con `--culture en` correcto.
- **Correcciones aplicadas:** `Path` ambiguo, asignación `ScriptFile[]` → `List`, `ExecutePlan` recibía `List` en vez de `ExecutionPlan` (y el plan era `DryRun: true`), `Watermark` obsoleto, resumen duplicado/no localizado, trial sin cierre seguro.
- **Arquitectura reforzada:** `App` es el composition root; `MainWindow` depende de `Application` + puertos de `Domain`. Nuevos `UiDependencies` y `UiTextLocalizer` (cambio de cultura en caliente). `RewindDB.Ui.csproj` referencia `Application` explícitamente. `AVLN3001` suprimido con justificación: la ventana no se carga por URI XAML.
- **Issue #3 — i18n interna:** cerrado en GitHub. `ExecutePlan`/`RollbackRunner` ya usaban `ITextLocalizer` (`5e20187`); se localizaron los literales restantes de `TrialService` y `TrialRegistry` con 3 claves nuevas por idioma. Especificado en `UC-02`. Sin literales de UI en `Application` (sólo queda el prompt de IA en inglés, que no es UI).
- **Cambio de arquitectura de UI aprobado:** UC-03 (`docs/use-cases/UC-03-gui-react-spa.md`). SPA servida por la API, Avalonia en paralelo hasta paridad, `db-connection-panel` como paquete npm con Storybook. Backend hexagonal intacto.
- **UC-03 Fase 1 completada:** `src/RewindDB.Web` con cliente tipado desde OpenAPI, Vitest (2 tests), proxy Vite→API, `wwwroot` servido por la API y Puerta 2 de CI con Node. Se corrigió el DI roto de la API (composición por request con el motor de `Connection.ProviderId`) y se añadieron `.Produces<T>()` a los 13 endpoints. Smoke HTTP completo: SPA, health, planes, apply dry-run, 404 API y fallback SPA.
- **UC-03 Fase 3 completada (Issue #18):** endpoints lectores (`/api/scripts/content`, `/api/sources/changes`, `/api/sources/materialize`, `/api/profiles`, `/api/projects`) con `AllowedPathPolicy` y `SourceProviderFactory` compartida con la CLI; TTL de trials con `LastActivityAt`, heartbeat, `ExpireIdleAsync` y `TrialExpiryWorker`. Clave `Trial_Expired` (76 en paridad). Build 0/0, 61/61 tests, `npm test` 5/5 y build OK; OpenAPI/cliente TS regenerados y smoke HTTP completo (200/400/404, expiración forzada).
- **UC-03 Fase 6 completada (Issue #21):** matriz de paridad publicada en `docs/PARIDAD_GUI.md`; el usuario decidió **retirar `RewindDB.Ui`**. Commit separado: proyecto eliminado de `RewindDB.slnx`, referencia de tests y `ThemeServiceTests.cs` (2 tests); documentación activa actualizada, histórica conservada. `dotnet build` 0/0 y `dotnet test` **62/62**. Limitación registrada: verificación manual en escritorio/navegador no realizada en este entorno (sin pantalla).
- **UC-20 completado (Issue #42, rama `feat/plan-profesional`):** *Plan* profesional —`FolderTree` compartido (extraído de Archivos), selección masiva sobre la selección efectiva, estadísticas, botón Actualizar y refresco automático tras guardar (`planRefreshed` conserva el documento abierto). `npm test` 47/47.\n- **UC-19 completado (Issue #41, rama `feat/archivos-completo`):** *Archivos locales* completo —browse con `Files` inmediatos + PUT que crea `.sql`, árbol carpeta+archivo que abre en el editor, recientes (5), filtro, crear con guarda anti-sobrescritura y refresco que conserva marcas. `npm test` 46/46, `dotnet test` 71+3, 328 claves `.resx`.\n- **UC-18 completado (Issue #40, rama `feat/probar-conexion`):** `POST /api/connections/test` (abre+verifica sin ejecutar SQL del usuario ni pedir password en el body) cableado al botón del panel con aviso de reversibilidad DDL; campos del paquete localizados desde la SPA. `npm test` 44/44, `dotnet test` 71+3, 321 claves `.resx`.\n- **UC-17 completado (Issue #39, rama `feat/shell-estado-profesional`):** barra de estado accionable (motor/base→Conexión, selección→Plan, cambios→Guardar, error→Reintentar) y preferencias de editor persistidas (fuente/ajuste/minimapa en `localStorage`, aplicadas a Monaco). `npm test` 43/43, 316 claves `.resx`. Primera unidad del plan de completitud (`docs/PLAN_COMPLETITUD_GUI.md`).\n- **UC-16 completado (Issue #1, rama `feat/publicacion-v010`):** auditoría de secretos OK, licencias al día (fuera Avalonia; aviso Oracle no-OSI), paquete `DamianGuidone.RewindDB` 0.1.0 verificado desde instalación limpia (`rewind providers` OK) y publicado como Release `v0.1.0` en GitHub con el `.nupkg` adjunto. Push a nuget.org: manual del usuario (API key). Repo de vuelta a **público** para el release. **Cola T0–T3 completa.**\n- **UC-15 completado (Issue #5, rama `feat/tests-integracion`):** tests de integración opcionales (`Category=Integration` + `IntegrationFact` que omite sin las variables del servicio): Git local real autocontenido y GitHub/Azure/GitLab gateados por entorno; CI los excluye por filtro. Suite: 71 superados + 3 omitidos sin credenciales.\n- **UC-14 completado (Issue #2, rama `feat/ci-puerta-node`):** workflow `quality-gates` con Puerta 2 Node (build+tests del paquete `db-connection-panel` —su `dist` está gitignoreado— y SPA completa) antes de las puertas .NET; test de cancelación determinista por reporter sin tocar el presupuesto. Run de Actions en verde (2m14s).\n- **UC-13 completado (Issue #4, rama `feat/azure-rest-client`):** `AzureDevOpsRestClient` único (org/PAT→`Basic`, base `dev.azure.com/{org}` o URL directa) usado por shelvesets, PRs Git y el tester de conexiones; sin cambios de contrato ni de prioridad sesión→entorno. `dotnet test` 70/70.\n- **UC-12 completado (Issue #32, rama `feat/gui-opciones-origen`):** *Orígenes remotos* muestra sólo los campos del origen elegido (`fieldsBySource`) y el request lleva sólo esas opciones. `npm test` 41/41.\n- **UC-11 completado (Issue #30, rama `feat/gui-ide-tabs`):** login por servicio en *Orígenes remotos* — `SourceCredentialStore` en memoria (sesión → entorno) + `SourceConnectionTester` (GitHub `/user`, Azure proyectos, GitLab `/user`, repo local), endpoints `GET/POST/DELETE /api/sources/connections` sin exponer secretos y tarjetas Probar/Quitar en la GUI. OAuth diferido por decisión (ver UC-11). La guía para obtener cada token vive en el manual integrado (pestaña *Tokens de conexión*, abierta desde *Conexiones*) y en la §8.1 del `MANUAL_USUARIO`. `npm test` 40/40, `dotnet test` 67/67, 313 claves `.resx`.\n- **UC-10 completado (Issue #29, rama `feat/gui-ide-tabs`):** explorador de carpetas en *Archivos locales* — `GET /api/scripts/browse` (hijos inmediatos sólo dentro de `AllowedPathPolicy`), árbol *Explorar* lazy tipo VS Code, carpeta persistida precargada con listado automático y raíces siempre visibles. Diagnóstico: `C:\RewindDB\scripts` respondía 400 por estar fuera de las raíces por defecto. `npm test` 37/37, `dotnet test` 62/62, 301 claves `.resx`.\n- **UC-09 completado (Issue #28, rama `feat/gui-ide-tabs`):** gestión de perfiles/proyectos desde *Conexión* — endpoints aditivos `POST/DELETE /api/profiles|projects` (upsert por nombre sobre `JsonProjectRepository`, sin contraseñas), alta/baja/uso en la GUI y campos del panel en dos columnas. `npm test` 34/34, `dotnet test` 62/62, smoke CRUD con `APPDATA` temporal, 298 claves `.resx`.\n- **UC-08 completado (Issue #27, rama `feat/gui-ide-tabs`):** panel lateral *Snippets* con catálogo tipado para los nueve motores (versión, tablas, columnas y crear+rollback; 36 snippets), insertar sin sobrescribir buffers y copiar con feedback. `npm test` 30/30, `dotnet test` 62/62, 277 claves `.resx`.
- **UC-07 completado (Issue #26, rama `feat/gui-ide-tabs`):** botones de acción con iconos SVG + etiqueta (guardar, rollback, analizar, ejecutar, aplicar, confirmar, descartar) en editor, consola y ejecución; referencia SSMS con estética moderna. `npm test` 26/26.
- **UC-06 completado (Issue #25, rama `feat/gui-ide-tabs`):** barra de acciones siempre visible en el editor —Guardar, Guardar rollback, **Analizar impacto**, **Ejecutar prueba** (un clic: abre transacción y ejecuta el SQL actual) y **Aplicar plan…** (abre la confirmación existente)— con señales a preview/trial/apply y resultados en la tab correcta; sin conexión/carpeta abre la vista adecuada. `npm test` 25/25.
- **UC-05 completado (Issue #24, rama `feat/gui-ide-tabs`):** shell por tabs reales (vistas laterales Archivos/Orígenes/Plan/Conexión/Historial y panel inferior Ejecución/Consola SQL), tabs de documentos con buffers por ruta, cierre seguro, scratch ejecutable y presets SQLite/DuckDB `:memory:`; diseño UC-05 y manual integrado de 11 pestañas. `npm test` 22/22, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 62/62; smoke HTTP sin regresiones.
- **UC-04 completado (Issue #22):** shell tipo IDE con barra de actividad de **iconos SVG y tooltips** (sin números), barras redimensionables, paneles colapsables, barra de estado con escudo, paleta `Ctrl+Shift+P` y **manual integrado** (`docs/GUI_MANUAL.md`); diseño compacto (cabecera de una línea, espaciado ajustado). Origen local de `.sql` vía `GET /api/scripts/list` con `AllowedPathPolicy`; selección enviada a plan/preview/apply; guardado de script y rollback; historial, atajos y persistencia. `.resx` 249 claves; manual completo del sistema y de la GUI con 8 pestañas integradas; `npm test` 19/19, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 62/62; smoke sin regresiones.
- **UC-03 Fase 5 completada (Issue #20):** 187 claves `.resx` (es-AR/en) generadas a JSON con `check_resx_parity.py --json-out` (script central copiado a `E:\Damian\Proyectos\Agente` y verificado en CI); `I18nProvider` con cambio de idioma en caliente y persistencia; API con `RequestCultureMiddleware` + `AmbientCultureTextLocalizer` (`?culture=` y `Accept-Language`); textos de la SPA desde los `.resx`, alto contraste, foco visible, `lang`, `aria-live` y Monaco `hc-black`. `npm test` 12/12, `dotnet test` 64/64, build 0/0 y smoke HTTP con ambos idiomas.
- **UC-03 Fase 4 completada (Issue #19):** flujo completo en la SPA — origen (cambios/materialización), plan con contenido de scripts, perfiles/proyectos, editor Monaco local con diff/minimap y keywords del motor, preview, apply/rollback/undo con confirmación, sugerencia IA sin ejecución automática, trial con heartbeat y expiración, y panel de resultados. `EngineDto.Keywords` aditivo (OpenAPI y cliente TS regenerados). `npm test` 10/10, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 61/61, smoke HTTP sin regresiones.
- **UC-03 Fase 2 completada:** `packages/db-connection-panel` publicable (`npm pack`, 10 kB), 8 tests, JS + `.d.ts` + CSS y Storybook con 7 historias. Componente controlado, esquemático, sin fetch ni secretos, con etiquetas traducibles y estilos temables; la SPA lo consume por `file:` con `resolve.dedupe` (corregido el error de doble React). Principio operativo del usuario: **cada parte de la solución debe ser reutilizable en otros proyectos**.
- **Documentación viva:** `AGENT.md`, `TASKS.md`, `MIDDLE.md`, `docs/CHANGELOG.md`, `docs/use-cases/UC-01-gui-real.md`, `docs/use-cases/UC-02-i18n-mensajes-internos.md`, `docs/use-cases/UC-03-gui-react-spa.md`.

## Contexto activo / decisiones

1. ~~WIP Issue #7~~ **resuelto**: continuar y cerrar (autorizado por el usuario).
2. **Arquitectura:** confirmada por el usuario — mantener Clean + Hexagonal en el backend, sin cambios estructurales. La UI es React por decisión explícita (UC-03); Avalonia fue retirada en la Fase 6.
3. **Scripts centralizados:** ruta real `E:\Damian\Proyectos\Agente`. Script reutilizable `check_resx_parity.py` registrado en `.opencode/tools/` y copiado a la carpeta central.
4. **Pendiente:** verificación manual de la GUI en escritorio (sin pantalla en este entorno) y elección del siguiente ítem del backlog. Sugerencia: Issue #5 (tests de integración opcionales con `Trait Category=Integration`). Issue #1 (publicación `v0.1.0`) requiere confirmación explícita antes de publicar.
5. **Dirección vigente:** UC-03 a UC-11 están en `main` (PR #31); queda un commit sin mergear en `feat/gui-ide-tabs` (`bd6c539`, manual de tokens en la GUI). El repo está **privado** hasta la publicación. Planificación Etapas 12–17 en `TASKS.md`: cierre de rama → UC-12 opciones por origen (#32) → UC-13 cliente Azure (#4) → UC-14 CI (#2) → UC-15 integración (#5) → UC-16 publicación `v0.1.0` (#1, con confirmación explícita). Cada unidad nueva: spec UC previa + rama desde `main`. **Cola T0–T3 completa** (publicación `v0.1.0` hecha, repo público). Sigue el **plan de completitud GUI** en `docs/PLAN_COMPLETITUD_GUI.md` (Etapas 18–30, UC-17→UC-29, una interacción por unidad): shell/estado → conexión real → archivos → plan → editor → ejecución → preview/IA → consola → historial/journal → orígenes → snippets → ayuda/a11y → decisión escritorio/PWA (gate). Issues creados: #39–#51. Seguimiento: #18–#51.

## Reglas operativas del protocolo (resumen)

1. Evaluar arquitectura antes de cambiarla; proponer y pedir confirmación explícita.
2. Verificar `gh` y la estructura de documentos antes de desarrollar.
3. Especificar el caso de uso en `docs/use-cases/UC-XX-*.md` (incluido diagrama Mermaid/PlantUML) **antes** de escribir código de producción.
4. Revisar `MIDDLE.md` antes de implementar; trabajar sobre el ítem activo y su rama.
5. Al cerrar una unidad: actualizar TASKS → MIDDLE → AGENT → CHANGELOG y hacer commit (Conventional Commits).
6. Al terminar un hito: reinicio de sesión limpia; primer turno = leer sólo estos cuatro documentos.

## Índice de documentación

| Documento | Rol |
| --- | --- |
| `TASKS.md` | Plan por etapas, backlog / en progreso / completadas |
| `MIDDLE.md` | Contratos, DTOs, puertos y impacto entre capas |
| `docs/CHANGELOG.md` | Histórico cronológico y trazabilidad de cambios |
| `docs/use-cases/` | Especificaciones de uso + diagramas |
| `docs/PARIDAD_GUI.md` | Matriz Avalonia vs SPA y decisión de retiro ejecutada (Fase 6) |
| `docs/UX_REVIEW.md` | Revisión UI/UX y decisión de shell tipo IDE (UC-04) |
| `docs/GUI_MANUAL.md` | Manual de usuario de la GUI (seguridad, flujo, reversibilidad y atajos) |
| `docs/use-cases/UC-04-workbench-origen-local.md` | Especificación del workbench, origen local y productividad |
| `docs/use-cases/UC-05-gui-ide-tabs-ux.md` | Shell por tabs, documentos, primera prueba y manual autónomo |
| `docs/use-cases/UC-06-gui-acciones-resultados.md` | Acciones visibles en el editor y resultados por tab |
| `docs/use-cases/UC-07-gui-botones-iconos.md` | Botones de acción con iconos estilo SSMS moderno |
| `docs/use-cases/UC-08-gui-snippets-por-motor.md` | Panel de snippets por motor (9×4) |\n| `docs/use-cases/UC-09-gui-gestion-conexion.md` | Gestión de perfiles/proyectos y conexión en dos columnas |\n| `docs/use-cases/UC-10-gui-explorador-carpetas.md` | Explorador de carpetas en Archivos locales |\n| `docs/use-cases/UC-11-origenes-conexiones.md` | Login por servicio (PAT en memoria del servidor) |
| `docs/COLA_EJECUCION.md` | Plan histórico Q1–Q5 (fuente de `TASKS.md`) |
| `docs/MAPEO.md` | Mapa monolito Python → capas |
| `docs/ISSUES_BORRADOR.md` | Borrador y correspondencia de los 7 issues de GitHub |
