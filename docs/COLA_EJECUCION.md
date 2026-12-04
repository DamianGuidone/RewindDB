# Cola de ejecución — RewindDB v1

Documento de trabajo. Aquí queda volcada **toda la planificación hasta hoy** con su estado real y el orden de ejecución pendiente. Se actualiza al cerrar cada item.

Última actualización: 2026-12-04.

---

## 1. Estado actual

| Aspecto | Estado |
| --- | --- |
| Solución | `RewindDB.slnx`, .NET 10, 6 proyectos (Domain, Application, Infrastructure, Cli, Ui, Tests) |
| Build | Correcto, **0 errores, 0 advertencias** |
| Tests | **40 pasando** (36 funcionales + 4 de rendimiento) |
| Motores de BD | 9: PostgreSQL, SQL Server, SQLite, MySQL, MariaDB, Oracle, DuckDB, CockroachDB, Firebird |
| Orígenes de código | 6: Azure TFVC shelvesets, Azure Git PR, GitHub rama, GitHub PR, GitLab MR, Git local |
| Persistencia | `FileSystemScriptRepository`, `JsonProjectRepository` (sin contraseñas) |
| Modo prueba | `TrialService`: ejecuta, devuelve filas, confirma o descarta; `DryRun`, `Undo` por journal |
| CLI | `providers`, `plan`, `apply`, `rollback`, `trial`, `profiles`, `source ...`, `preview`, `undo`, `rollback-suggest`, `help` |
| API | `RewindDB.Api` con OpenAPI 3.1 en `/openapi/v1.json` y Swagger UI en `/swagger`; endpoints de catálogo, planes, ejecución, trials, impacto, undo e IA |
| i18n | es-AR por defecto + en; `REWINDDB_CULTURE` / `--culture` |
| Temas | Avalonia 12.2.1, FluentTheme, Light / Dark / HighContrast |
| Seguridad | Sin datos reales ni nombres de cliente; PAT/tokens sólo por entorno; licencia MIT |

Documentos relacionados: `README.md`, `docs/MAPEO.md`, `docs/PLAN_INTEGRACIONES.md`, `docs/DOMINIO.md` (en SqlCanvas), `evaluacion/RUBRICA.md` (en el portafolio).

---

## 2. Estado de las interacciones del plan

| # | Interacción | Estado | Artefacto |
| --- | --- | --- | --- |
| 1 | IA gratuita para rollbacks | ✅ HECHA | `IRollbackGenerator`, Ollama local + Gemini opt-in, sanitización, prompt v1, 4 tests |
| 2 | Internacionalización | ✅ HECHA | `ITextLocalizer`, `Messages.resx`, `Messages.en.resx`, 4 tests |
| 3 | Tema claro / oscuro / alto contraste | ✅ HECHA | `RewindDB.Ui`, `ThemeService`, 2 tests |
| 4 | Azure DevOps shelvesets (TFVC) | ✅ HECHA | `AzureShelvesetProvider`, REST 7.1, 2 tests |
| 5 | GitHub por rama | ✅ HECHA | `GitHubBranchProvider`, Octokit 14, 2 tests |
| 6 | Más orígenes | ✅ HECHA | GitHub PR, Azure Git PR, GitLab MR, Git local; 4 tests |
| 7 | Impact Preview + Undo | ✅ HECHA | `PreviewImpact`, `UndoApplied`, `CountRewrite`, borrado de journal, 4 tests |
| 8 | Seguridad, licencias y publicación | **PENDIENTE** | — |
| 9 | Puertas de calidad | **PARCIAL** | CI existe; faltan auditoría de secretos y tests de integración |
| 10 | Orden de ejecución | Documento | Este archivo |

---

## 3. Cola de ejecución (en orden)

### Q1 — Interacción 7: Impact Preview + Undo (diferencial) — ✅ HECHA

**Cerrada**: `PreviewImpact` (DDL no reversible, escrituras sin WHERE y `COUNT(*)` estimado), `UndoApplied` (rollback + borrado de journal + commit), `CountRewrite`, CLI `preview`/`undo`, endpoints `/api/preview` y `/api/undo`, 4 tests. No se ejecutó contra motor real.

- [ ] `ImpactPreview` antes de aplicar:
  - [ ] conteo estimado de filas afectadas (`COUNT(*)` sobre el `WHERE` cuando se pueda derivar),
  - [ ] aviso de DDL no reversible según `ProviderCapabilities.SupportsTransactionalDdl`,
  - [ ] detección de `DELETE`/`UPDATE` sin `WHERE`,
  - [ ] estimación de bloqueo a partir del historial del journal.
- [ ] `Undo` de un comando: `rewind undo --journal <clave>`:
  - [ ] busca la entrada del journal,
  - [ ] ejecuta el rollback emparejado o la sugerencia de IA revisada,
  - [ ] verifica que el estado quedó como antes.
- [ ] Reporte con trazabilidad completa: **origen (shelveset/rama/PR/commit) → script → ejecución → rollback → journal**.
- [ ] Conectar `TrialService` con el preview.
- [ ] Tests: preview sin ejecutar, bloqueo de DDL no reversible, undo exitoso y undo sin entrada.
- [ ] **Aceptación**: flujo demo — seleccionar un shelveset, ver impacto, aplicar en trial, descartar, y el reporte muestra origen y qué se deshizo.

### Q2 — Interacción 1: IA gratuita para rollbacks (extra) — ✅ HECHA

**Cerrada**: `IRollbackGenerator`, `OllamaRollbackGenerator` (local, por defecto), `GeminiRollbackGenerator` (opt-in con `REWINDDB_AI_KEY`), `RollbackPrompt` con sanitización y prompt versionado, `SuggestRollback`, CLI `rollback-suggest`, endpoint `/api/rollback-suggest`, 4 tests con modelos falsos. Ninguna prueba llama a un modelo real.

- [ ] Puerto `IRollbackGenerator`: `Task<RollbackSuggestion> SuggestAsync(ScriptFile script, CancellationToken ct)`.
- [ ] Adaptador `OllamaRollbackGenerator` (default, sin clave, sin salida de datos).
- [ ] Adaptador `GeminiRollbackGenerator` (opt-in explícito, clave por `REWINDDB_AI_KEY`).
- [ ] Sanitización de literales/valores sensibles antes de enviar a la nube.
- [ ] Prompt versionado en `docs/prompts/`.
- [ ] Tests con respuestas *fixture*: la CI **nunca** llama a un modelo real.
- [ ] Salida siempre marcada como **sugerencia**, requiere revisión humana y se muestra en el diff.
- [ ] **Aceptación**: `rewind rollback-suggest --script <archivo>` imprime una sugerencia no verificada y no ejecuta nada; sin provider disponible degrada sin romper.

### Q3 — Deuda técnica acumulada (siguiente)

- [ ] Localizar los mensajes internos de `ExecutePlan` y `RollbackRunner` (hoy en español fijo) usando `ITextLocalizer`.
- [ ] Extraer `AzureDevOpsRestClient` compartido: hoy la autenticación Basic está duplicada entre `AzureShelvesetProvider` y `AzureGitPullRequestProvider`.
- [ ] Tests de integración **opcionales** (`Trait Category=Integration`), habilitados sólo por variables de entorno, contra motores y orígenes reales. Nada de esto por defecto.
- [ ] Ajustar los recursos de alto contraste de Avalonia si la variante derivada de Dark no alcanza.
- [x] Conectar la GUI real: diff lado a lado, editor y resultados en `MainWindow`, usando sólo casos de uso — **UC-01, Issue #7, rama `feat/gui-real`** (2026-12-04).

### Q4 — Interacción 8: Seguridad, licencias y publicación

- [ ] Auditoría de secretos en CI (PAT, tokens, `.env`, `.db`).
- [ ] README público con quickstart, capturas con datos sintéticos y GIF del flujo `trial`.
- [ ] `dotnet pack` del tool, primer release `v0.1.0`.
- [ ] Verificar compatibilidad de licencias de dependencias (Npgsql, MySqlConnector, Oracle, Firebird, DuckDB, Octokit, Avalonia, LibGit2Sharp) con MIT.
- [ ] **Aceptación**: `dotnet tool install -g DamianGuidone.RewindDB` y `rewind providers` desde máquina limpia.

### Q5 — Interacción 9: Puertas de calidad

- [ ] CI con build + 32 tests funcionales + 4 de rendimiento (`Trait Category=Performance`) + auditoría de secretos.
- [ ] Fallar el build si se rompen los objetivos: 5.000 scripts < 2 s, plan < 500 ms, 1.000 scripts < 60 s, cancelación < 100 ms.
- [ ] **Aceptación**: `dotnet test` verde en local y en GitHub Actions, sin credenciales.

---

## 4. Decisiones ya tomadas (no reabrir salvo que pidas lo contrario)

| Decisión | Motivo |
| --- | --- |
| Reescritura limpia en `v1/`, repo original intacto | El archivo recuperado es referencia de comportamiento, no código a copiar |
| Cero datos/nombres de cliente; secretos por entorno | Restricción explícita: nada que parezca de Sistran |
| PostgreSQL como motor inicial + `IDbProvider` | Multi-motor requerido; los otros ocho son adaptadores |
| REST 7.1 con `HttpClient` para Azure | El NuGet oficial arrastraba `Cryptography.Xml` con 11 avisos altos y `Drawing.Common` crítico |
| Octokit.NET para GitHub, LibGit2Sharp para git local | Clientes oficiales sin vulnerabilidades |
| `TrialService` descarta por defecto; `--commit` confirma | "Probar algo y tirarlo atrás fácil" |
| IA como sugerencia revisable, nunca ejecución automática | Seguridad y trazabilidad |
| Avalonia para la GUI | Temas Light/Dark nativos y multiplataforma |

---

## 5. Verificación rápida

```bash
dotnet build RewindDB.slnx --nologo
dotnet test RewindDB.slnx --nologo
dotnet test RewindDB.slnx --filter Category=Performance --nologo
dotnet src/RewindDB.Cli/bin/Debug/net10.0/RewindDB.Cli.dll help --culture en
dotnet src/RewindDB.Cli/bin/Debug/net10.0/RewindDB.Cli.dll source providers
dotnet src/RewindDB.Cli/bin/Debug/net10.0/RewindDB.Cli.dll trial --provider sqlite --script "SELECT 1;"
```

Estado esperado hoy: **build 0/0, 32 tests verdes, 6 orígenes listados, ayuda en inglés disponible**.

---

## 6. Registro de avances

| Fecha | Avance |
| --- | --- |
| 2026-12-01 | Domain + Application + PostgreSQL + 7 tests + CI + licencia |
| 2026-12-01 | Seis motores + modo prueba + repositorios + CLI + 12 tests |
| 2026-12-01 | Nueve motores + rendimiento confirmado + 14 tests |
| 2026-12-02 | Azure shelvesets + 16 tests; decisión REST vs NuGet vulnerable |
| 2026-12-02 | GitHub por rama + 18 tests |
| 2026-12-02 | Seis orígenes + 22 tests |
| 2026-12-02 | i18n + temas + 32 tests. Estado volcado en `COLA_EJECUCION.md` |
| 2026-12-02 | API con OpenAPI + Swagger UI; Q1 Impact Preview + Undo; Q2 IA gratuita; 40 tests |
| 2026-12-04 | Documentos vivos (`AGENT`, `TASKS`, `MIDDLE`, `CHANGELOG`, `use-cases`); UC-01 e Issue #7: GUI real conectada en `feat/gui-real`, build 0/0, 40/40 tests |
