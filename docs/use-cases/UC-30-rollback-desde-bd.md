# UC-30 — Rollback autogenerado desde la BD y diff contra el original

- **ID:** UC-30
- **Issue:** [#66](https://github.com/DamianGuidone/RewindDB/issues/66)
- **Rama:** `feat/rollback-desde-bd` (desde `main`)
- **Estado:** Implementado el 2026-12-07 · Rollback desde BD, diff vs BD, vista Rollback y ejecutar selección verificados

## 0. Evaluación arquitectónica y criterio técnico

El flujo «tengo N scripts para aplicar» tenía dos fricciones concretas:

1. El Plan **contaba** los scripts sin rollback pero no ofrecía ninguna acción: había que abrir cada archivo y buscar la sugerencia IA en el panel de ejecución (que además requiere IA configurada).
2. El único diff del editor comparaba el script **contra su rollback**, no contra el objeto vigente en la BD: sin rollback no había comparación posible, justo cuando un `CREATE OR ALTER PROCEDURE` cambia sobre un original.

La mejora trae la **definición vigente del objeto desde la propia BD** (sólo lectura, sin ejecutar SQL del usuario ni crear el journal) y de ahí deriva dos cosas: el lado izquierdo del diff y el rollback determinista. Sin IA, sin tocar disco hasta que el usuario guarda.

## Objetivo (recorrido del usuario)

1. En el **Plan**, cada fila muestra su estado: *con rollback* / *sin rollback — Generar* / *borrador listo — Revisar*. Un botón **Generar faltantes (n)** genera los borradores de todos los seleccionados sin rollback, y **Guardar generados (n)** los persiste como `*_VOLVER.sql` (sólo tras confirmación explícita del usuario).
2. En el **editor**, el modo de comparación pasa de un checkbox ambiguo a tres modos: *Editor*, *Diff vs rollback* y *Diff vs BD*. «Comparar vs BD» trae la definición actual y muestra qué existe / qué es nuevo / no soportado.
3. **«Usar original como rollback»** deja la definición de la BD (o el `DROP IF EXISTS` si el objeto es nuevo) como borrador de rollback revisable.
4. **Vista Rollback editable** en el editor (patrón de la versión simplificada `ApplyDB.py`: combo *Script original | Rollback*): hoy el borrador de rollback no tiene superficie de edición; con la vista se puede revisar, ajustar y recién ahí guardar.
5. **Ejecutar selección** desde el editor (también presente en `ApplyDB.py`): botón habilitado sólo con texto seleccionado; ejecuta **sólo el fragmento** vía la Consola de pruebas (transacción reversible, con destino visible), no el archivo entero. Y **«Rollback con selección»**: crea el borrador con el fragmento o lo agrega al existente.

## Diseño detallado

### Backend (determinista, sólo lectura)

- `POST /api/object-definition` `{ connection, script }` → `ObjectDefinitionDto { Supported, Exists, ObjectType, ObjectName, DefinitionSql, SuggestedRollbackSql, Detail }`.
  - Parsea del script la primera sentencia `CREATE [OR ALTER|OR REPLACE] PROCEDURE|FUNCTION|TRIGGER|VIEW [schema.]name` (también `ALTER ...` y alias `PROC`).
  - Consulta el catálogo según el motor y compone la definición completa; abre sesión **sin** `VerifyAsync` (no crea journal: es una lectura).
  - Si el objeto no se detecta o el motor/tipo no está soportado, responde `Supported=false` con detalle, para que la GUI explique y derive a la sugerencia IA.
- Matriz de catálogo/rollback:
  | Motor | Definición vigente | Rollback si existe | Rollback si es nuevo |
  | --- | --- | --- | --- |
  | SQL Server | `sys.sql_modules.definition` | `CREATE OR ALTER ...` (o `DROP TRIGGER` + definición en triggers) | `DROP <tipo> IF EXISTS` |
  | PostgreSQL / CockroachDB | `pg_get_functiondef` / `pg_get_viewdef` / `pg_get_triggerdef` | definición tal cual (`OR REPLACE`) o `CREATE OR REPLACE VIEW` | `DROP <tipo> IF EXISTS` |
  | MySQL / MariaDB | `SHOW CREATE PROCEDURE/FUNCTION/VIEW` | `DROP ... IF EXISTS` + definición | `DROP ... IF EXISTS` |
  | SQLite | `sqlite_master.sql` (vistas/triggers) | `DROP ... IF EXISTS` + definición | `DROP ... IF EXISTS` |
  | Oracle / Firebird / DuckDB | no soportado en esta UC | — (deriva a IA/manual) | — |
- El rollback generado lleva encabezado de aviso («revisá antes de aplicar») y **nunca se guarda solo**: el endpoint sólo lo devuelve; la persistencia sigue siendo `PUT /api/scripts/rollback` con confirmación del usuario.
- Limitación declarada: un archivo con varios objetos reporta el primero; los nombres se validan como identificadores simples y se escapan como literales.

### Frontend

- `PlanPanel`: columna Rollback accionable (badge + Generar/Revisar), toolbar con *Generar faltantes (n)* y *Guardar generados (n)*; callbacks opcionales desde `App` (presentes sólo con motor elegido).
- `App`: radios de modo de comparación; estado `dbInfo`/`dbOriginal`; handlers `generateRollbackForScript` (individual y en lote, secuencial, con errores por archivo sin detener el resto), guardado en lote reutilizando `saveRollback`; «Usar original como rollback» reutiliza el canal de borradores existente (`rollbackDrafts`).
- Vista `Script | Rollback` (`select` en la barra del editor): en *Rollback* el mismo editor edita `effectiveRollback` y escribe en `rollbackDrafts`; los modos diff sólo aplican a la vista Script.
- Selección: `SqlEditor` reporta el texto seleccionado (`onSelectionChange`; Monaco `onDidChangeCursorSelection`, fallback `textarea` en tests). Botones *Ejecutar selección* (abre la Consola y ejecuta sólo el fragmento vía señal dedicada de `TrialPanel`, reusando su transacción con TTL) y *Rollback con selección* (crea/agrega al borrador, sólo en vista Script).
- Textos nuevos desde `.resx` (es/en); OpenAPI y `schema.d.ts` regenerados.

## Criterios de aceptación

- [x] El Plan muestra el estado por fila y permite generar el rollback faltante (individual y en lote) y guardarlo sólo con clic explícito.
- [x] El editor compara el archivo contra la definición vigente en la BD (existe / es nuevo / no soportado) en modo diff.
- [x] «Usar original como rollback» deja un borrador revisable; nada se escribe a disco sin confirmación.
- [x] El endpoint es de sólo lectura (no ejecuta el script ni crea journal) y responde `Supported=false` claro fuera de la matriz.
- [x] La vista Rollback permite revisar/editar el borrador generado antes de guardarlo.
- [x] Ejecutar selección corre sólo el fragmento (por la Consola de pruebas) y Rollback con selección crea/agrega el borrador.
- [x] Tests .NET del parser/catálogo/rollback (14) y de la SPA del flujo nuevo (3); `npm test` **70/70**, `dotnet test` **87+3**, builds OK, smoke SQLite del endpoint en verde; 398 claves `.resx`.
