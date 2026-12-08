# UC-25 — Historial y journal del servidor

- **ID:** UC-25
- **Issue:** [#47](https://github.com/DamianGuidone/RewindDB/issues/47)
- **Rama:** `feat/historial-journal` (desde `main`; Paso 9 del plan — UC-24 (consola) queda pendiente antes de UC-26)
- **Estado:** Implementado el 2026-12-07 · Journal del servidor verificados (endpoint, GUI y persistencia)

## 0. Evaluación arquitectónica y criterio técnico

Aditivo y sobre patrones existentes: cada sesión ya sabe hablar con `rewinddb_journal` en su dialecto (`JournalCreate/Read/Write/DeleteSql` en `RelationalSessionBase`); listar es un `SELECT` más por proveedor con la misma conversión a texto de `applied_at` que ya usa `JournalReadSql`. El endpoint sigue el patrón de UC-18 (com `--no-verify`): compone el perfil con `ToProfile(ConnectionDto)` —sin password en el body—, abre, asegura la tabla (`VerifyAsync`) y lista. La GUI suma la vista de servidor al Historial local existente y corrige su columna de resultado.

## Objetivo

1. En *Historial*, además del registro local: **journal del servidor** para la conexión actual (script_key + fecha de aplicación), cargable con un botón y filtrable por texto.
2. Corregir la columna **Resultado** local: hoy muestra la cantidad de mensajes; debe mostrar Correcto/Con errores.

## Hallazgos

| Hoy | Problema |
| --- | --- |
| Historial = sólo `localStorage` | Lo aplicado antes/desde otro cliente no se ve |
| Columna Resultado = `messages.length` | No dice si la corrida salió bien |
| `IDbSession` sin listar | No hay forma de auditar qué quedó en el journal |

## Diseño detallado

### Backend aditivo

- Dominio: `JournalEntry(string ScriptKey, string AppliedAt)`; `IDbSession.ListJournalAsync(ct)`.
- `RelationalSessionBase`: nuevo abstracto `JournalListSql` + implementación común (cmd sin transacción, lector de 2 columnas en texto).
- Cada proveedor: `JournalListSql` con la misma conversión de fecha que su `JournalReadSql` (`::text`, `CONVERT`, `CAST AS CHAR`, `TO_CHAR`, directo en SQLite, `CAST AS VARCHAR` en Firebird/DuckDB según su dialecto vigente).
- `POST /api/journal/list` con `ConnectionDto` → `JournalListDto { Entries }`, errores del proveedor → 400.

### GUI

- `HistoryPanel`: props de conexión; sección *Journal en el servidor* con botón *Cargar journal* (deshabilitado sin motor), filtro por texto sobre `scriptKey` y tabla script/fecha.
- Columna Resultado local: `WebSuccess`/`WebWithErrors` según `entry.success`.

## Criterios de aceptación

- [x] Con SQLite `:memory:`/archivo, tras aplicar, el journal lista las entradas con su fecha (endpoint + GUI).
- [x] La tabla local muestra Correcto/Con errores en Resultado.
- [x] El filtro reduce filas sin recargar; sin motor, el botón está deshabilitado con su tooltip de título.
- [x] `dotnet test` **73 superados + 3 omitidos**, `npm test` **59/59**, builds y CI en verde; OpenAPI regenerado; smoke del endpoint; 354 claves `.resx`.

**Bug corregido en esta UC:** `ExecutePlan` escribía el journal *después* del commit por script, en una transacción que se perdía al cerrar la sesión (el journal no persistía entre sesiones). Ahora el insert va dentro de la misma transacción, antes del commit; cubierto por test de persistencia entre sesiones.
