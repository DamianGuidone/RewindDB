# UC-22 — Ejecución profesional

- **ID:** UC-22
- **Issue:** [#44](https://github.com/DamianGuidone/RewindDB/issues/44)
- **Rama:** `feat/ejecucion-profesional` (desde `main`; Etapa 23 del plan de completitud)
- **Estado:** Especificado antes del código · En progreso

## 0. Evaluación arquitectónica y criterio técnico

El dominio ya modela el resultado por script (`ExecutionReport.Results` con `ScriptResult { Name, Status, Elapsed, Message }`); la API lo descarta y sólo devuelve mensajes planos. Esta UC expone eso mismo de forma **aditiva** (`ExecutionResultDto.Scripts`) sin tocar los casos de uso. La cancelación usa el `CancellationToken` que Minimal APIs ya pasa a los endpoints (al abortar el fetch, ASP.NET cancela; `ExecutePlan` chequea entre scripts y el comando en curso recibe el token): sólo falta cablear `AbortSignal` en el cliente. Reintentar fallidos reusa el mismo apply con `selectedPaths` acotado a los errores —sin endpoints nuevos—.

## Objetivo

1. **Resultados por script** en la GUI: tabla nombre/estado/mensaje tras apply, rollback o undo.
2. **Cancelar** una ejecución en curso (botón durante la operación, con aviso claro de lo ya confirmado).
3. **Reintentar fallidos**: tras un apply con errores, botón que reaplica sólo los scripts fallidos, pasando por la confirmación habitual.
4. **Dry-run visible**: checkbox «Simulación (dry-run)» en las opciones (hoy el apply siempre va con `dryRun: false` fijo).

## Hallazgos

| Hoy | Problema |
| --- | --- |
| `ExecutionResultDto` = contadores + `Messages[]` | El detalle por script se pierde entre líneas de log |
| Sin forma de detener una corrida larga | Hay que cerrar la pestaña o esperar |
| Un script que falla obliga a reaplicar todo (el journal salta los OK, pero no es explícito) | Sin botón de reintento acotado |
| `dryRun: false` hardcodeado en la SPA | La simulación sólo existe vía preview/CLI |

## Flujo principal

1. **Aplicar** (con confirmación) → durante la corrida hay **Cancelar ejecución**; al terminar, tabla por script con estado y mensaje.
2. Si hubo errores → **Reintentar fallidos** → confirmación → apply con `selectedPaths` = sólo los fallidos.
3. Con *Simulación* tildada, el apply corre en dry-run: la tabla muestra todo *Omitido* y no escribe nada.

## Diseño detallado

### API aditiva

- `ScriptResultDto { Name, Status, ElapsedSeconds, Message }` y `ExecutionResultDto.Scripts` mapeado desde `ExecutionReport.Results` en `ToDto` (los rollbacks internos van como `rollback:<name>`, igual que hoy en el dominio).

### GUI

- `client`: `apply/rollback/undo` aceptan `AbortSignal` opcional (`post(..., signal)`).
- `ExecutionPanel`: `AbortController` por corrida + botón Cancelar mientras `run.loading`; estado `cancelled` con aviso (el error de abort no se muestra como fallo); checkbox de dry-run en `options`; tabla de resultados (`Scripts`) bajo el resumen; *Reintentar fallidos* con `retryPaths` que entran en la confirmación de apply habitual.

## Criterios de aceptación

- [ ] Tras aplicar, la tabla muestra cada script con estado (Correcto/Error/Omitido) y su mensaje.
- [ ] Cancelar durante una corrida aborta el fetch, muestra el aviso y no una alerta de error.
- [ ] *Reintentar fallidos* reaplica sólo los scripts con error, tras su confirmación.
- [ ] Con Simulación tildada, el apply envía `dryRun: true`.
- [ ] `npm test`, `dotnet test`, builds y CI en verde; OpenAPI regenerado.
