# Borrador de issues para GitHub

Generado desde `COLA_EJECUCION.md` (items Q3, Q4 y Q5). **Los 7 issues ya están creados** en https://github.com/DamianGuidone/RewindDB/issues con sus etiquetas y milestones:

| # en GitHub | Contenido |
| --- | --- |
| 3 | Issue 1 — Localizar mensajes internos de `ExecutePlan` y `RollbackRunner` |
| 4 | Issue 2 — Extraer `AzureDevOpsRestClient` compartido |
| 5 | Issue 3 — Tests de integración opcionales |
| 7 | Issue 4 — Conectar la GUI real |
| 6 | Issue 5 — Ajustar alto contraste de Avalonia |
| 1 | Issue 6 — Auditoría de secretos y publicación v0.1.0 |
| 2 | Issue 7 — Puertas de calidad en CI |

Milestones asignados: borrador 1-3 (GitHub #3, #4, #5) → **Backlog**; borrador 4-5 (GitHub #7, #6) → **v0.2.0 - GUI real**; borrador 6-7 (GitHub #1, #2) → **v0.1.0 - Publicación**. Para recrearlos: `scripts/create-issues.ps1`.

---

## Issue 1 — Localizar los mensajes internos de `ExecutePlan` y `RollbackRunner`

**Etiquetas:** `deuda-tecnica`, `i18n`, `buen-primer-issue`

**Cuerpo:**

La CLI y `TrialService` ya usan `ITextLocalizer`, pero los mensajes internos de `ExecutePlan` y `RollbackRunner` siguen en español fijo (`Ejecutando`, `ERROR`, `Rollback`, `Omitido`).

Tareas:
- [ ] Inyectar `ITextLocalizer` (opcional, con `PassthroughTextLocalizer` por defecto).
- [ ] Agregar claves a `Messages.resx` y `Messages.en.resx`.
- [ ] Verificar `rewind apply --culture en` y `rewind rollback --culture en`.

Criterio de aceptación: no queden literales de UI en `Application`, y los tests de localización sigan pasando.

---

## Issue 2 — Extraer `AzureDevOpsRestClient` compartido

**Etiquetas:** `deuda-tecnica`, `refactor`

**Cuerpo:**

La autenticación Basic con PAT está duplicada entre `AzureShelvesetProvider` y `AzureGitPullRequestProvider`.

Tareas:
- [ ] Crear `Infrastructure/Sources/Azure/AzureDevOpsRestClient` con `GetAsync(relativeUrl, ct)`.
- [ ] Inyectarlo en ambos proveedores.
- [ ] Mantener los tests con `HttpMessageHandler` falso.

Criterio de aceptación: una sola implementación de credenciales y 0 advertencias en el build.

---

## Issue 3 — Tests de integración opcionales contra motores y orígenes reales

**Etiquetas:** `testing`, `integracion`

**Cuerpo:**

Los proveedores REST/Octokit se probaron con respuestas falsas; sólo SQLite y git local se ejecutaron de verdad.

Tareas:
- [ ] Marcar con `Trait Category=Integration`.
- [ ] Habilitarlos sólo con variables de entorno (`REWINDDB_AZURE_ORG`, `REWINDDB_GITHUB_TOKEN`, etc.).
- [ ] Ningún test de integración corre en CI por defecto.

Criterio de aceptación: `dotnet test` sigue verde sin credenciales; con credenciales, los tests de integración ejecutan y fallan con mensaje claro si el servicio no responde.

---

## Issue 4 — Conectar la GUI real: diff, editor y resultados

**Etiquetas:** `ui`, `avalonia`, `mejora`

**Cuerpo:**

`RewindDB.Ui` hoy es una carcasa que cambia tema e idioma. Los casos de uso ya existen.

Tareas:
- [ ] Diff lado a lado con minimapa (del programa original).
- [ ] Editor de scripts con resaltado por `IDbProvider.Keywords`.
- [ ] Panel de resultados del `TrialService`.
- [ ] La UI depende sólo de `Application` + composición en el host.

Criterio de aceptación: se puede seleccionar un origen, ver el plan, probar en trial y descartar sin salir de la ventana.

---

## Issue 5 — Ajustar recursos de alto contraste de Avalonia

**Etiquetas:** `ui`, `accesibilidad`

**Cuerpo:**

`HighContrast` hoy es un `ThemeVariant` derivado de Dark.

Tareas:
- [ ] Definir `ResourceDictionary.ThemeDictionaries` con clave `HighContrast`.
- [ ] Verificar contraste de textos, botones y resaltado de SQL.

Criterio de aceptación: el modo alto contraste no depende de colores del tema oscuro.

---

## Issue 6 — Auditoría de secretos y primera publicación `v0.1.0`

**Etiquetas:** `release`, `seguridad`

**Cuerpo:**

Tareas:
- [ ] Auditoría de secretos en CI (PAT, tokens, `.env`, `.db`).
- [ ] README público con quickstart, capturas con datos sintéticos y GIF del flujo `trial`.
- [ ] `dotnet pack` del tool y release `v0.1.0`.
- [ ] Verificar licencias de dependencias (Npgsql, MySqlConnector, Oracle, Firebird, DuckDB, Octokit, Avalonia, LibGit2Sharp, Swashbuckle) contra MIT.

Criterio de aceptación: `dotnet tool install -g DamianGuidone.RewindDB` y `rewind providers` desde máquina limpia.

---

## Issue 7 — Puertas de calidad en CI

**Etiquetas:** `ci`, `testing`

**Cuerpo:**

Tareas:
- [ ] CI con build, 36 tests funcionales, 4 de rendimiento (`Trait Category=Performance`) y auditoría de secretos.
- [ ] Fallar el build si se rompen: 5.000 scripts < 2 s, plan < 500 ms, 1.000 scripts < 60 s, cancelación < 100 ms.

Criterio de aceptación: `dotnet test` verde en local y GitHub Actions, sin credenciales.
