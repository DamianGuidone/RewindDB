# UC-31 — Grilla de resultados estilo SSMS, depuración por pasos y planes de ejecución

- **ID:** UC-31
- **Issue:** [#68](https://github.com/DamianGuidone/RewindDB/issues/68)
- **Rama:** `feat/grilla-debug` (desde `main`; Etapa 32)
- **Estado:** Implementado el 2026-12-08 · Grilla SSMS, depuración por pasos y planes verificados

## 0. Evaluación arquitectónica y criterio técnico

Tres carencias de la consola de pruebas, todas resolubles sobre el trial existente:

1. **Sin nombres de columna:** `IDbSession.QueryAsync` devuelve sólo valores; la grilla «estilo SSMS» necesita encabezados. Se agrega un resultado tipado con columnas sin romper el contrato actual (`Columns` aditivo en `TrialStatementDto`).
2. **Sin depuración:** el debugger nativo de SSMS no es viable desde la web y dentro de un SP la sentencia es atómica en el servidor. Lo viable en todos los motores es un **step-through por sentencia** sobre la transacción de prueba (`SplitStatements` ya existe por proveedor): breakpoints, paso a paso y descarte con rollback.
3. **Sin planes:** cada motor tiene su mecanismo; se unifica tras un endpoint de sólo lectura que **nunca ejecuta** la sentencia (sólo SELECT/WITH).

## Objetivo

1. **Grilla de resultados:** cada sentencia de lectura de la prueba muestra su result set con encabezados, numeración, `NULL`, conteo/tiempo, error destacado y copiar TSV/CSV por grilla.
2. **Depuración por pasos:** modo debug en la Consola con lista de sentencias, breakpoints, *Paso*, *Continuar* (hasta breakpoint), *Detener y descartar*; la línea actual se resalta en el editor.
3. **Plan de ejecución:** botón «Ver plan» por sentencia de lectura; JSON como árbol, XML/texto como texto formateado; no soportado ⇒ mensaje claro.

## Diseño detallado

### Backend

- `DbQueryResult(Columns, Rows)` en Domain; `IDbSession.QueryWithColumnsAsync` (implementado en `RelationalSessionBase` con `reader.GetName`; `QueryAsync` se mantiene para catálogos/conteos).
- `TrialStatementResult.Columns` y `TrialStatementDto.Columns` (aditivo, nullable). `TrialService` usa el query tipado para sentencias de lectura.
- `POST /api/explain` `{ connection, statement }` → `ExplainDto { Supported, Format (json|xml|text), PlanText, Detail }`:
  | Motor | Mecanismo | Formato |
  | --- | --- | --- |
  | PostgreSQL / CockroachDB | `EXPLAIN (FORMAT JSON)` | json |
  | MySQL / MariaDB | `EXPLAIN FORMAT=JSON` | json |
  | DuckDB | `EXPLAIN (FORMAT JSON)` | json |
  | SQL Server | `SET SHOWPLAN_XML ON` → sentencia → `OFF` (misma sesión, no ejecuta) | xml |
  | SQLite | `EXPLAIN QUERY PLAN` | text |
  | Oracle / Firebird | no soportado en esta UC | — |
  Sólo sentencias que empiezan con `SELECT`/`WITH` (tras comentarios); el resto responde `Supported=false`.
- Lógica pura de construcción de consultas en `ExplainPlanner` (Infrastructure), testeable sin BD.

### Frontend

- `ResultsGrid`: tabla con encabezado fijo, `#`, `NULL` atenuado, numéricos a la derecha, copiar TSV/CSV del result set actual. Nombres de fallback `col1…` cuando el backend no manda columnas (compatibilidad).
- `TrialPanel`: los resultados se renderizan por sentencia (resumen + grilla si hay filas + error). Modo debug: lista de sentencias (utilidad `splitStatements` que respeta literales/comentarios y separadores `GO`), toggles de breakpoint accesibles, *Iniciar depuración / Paso / Continuar / Detener*; cada paso ejecuta **una** sentencia en el trial abierto. Callback `onDebugLine(line)` sube a `App` y resalta la línea en Monaco (`deltaDecorations`).
- `ExecutionPlanView`: árbol recursivo para JSON (`Plan Node Type`/`Relation Name` genérico: nombre + detalle, hijos indentados), `<pre>` para XML/texto. Botón «Ver plan» por sentencia de lectura en la consola.
- Textos nuevos desde `.resx`; OpenAPI y `schema.d.ts` regenerados.

## Limitaciones declaradas

- El paso de depuración es **por sentencia**: dentro de un procedimiento/función el cuerpo se ejecuta atómico. El debugger línea a línea dentro de PL/pgSQL (`plpgsql_debugger`) queda como integración futura específica.
- `splitStatements` del cliente es una aproximación suficiente para depurar (respeta literales, comentarios y `GO`); la ejecución real sigue separando el servidor por motor.
- Planes: Oracle/Firebird sin soporte en esta UC; SQL Server requiere permisos de SHOWPLAN (el error del motor se muestra tal cual).

## Criterios de aceptación

- [x] La consola muestra grillas con encabezados reales, NULL, errores y copiar TSV/CSV; sin datos, degradada como hoy.
- [x] Modo paso a paso: breakpoints, Paso, Continuar hasta breakpoint, Detener y descartar (rollback); la línea actual se resalta en el editor.
- [x] «Ver plan» trae el plan sin ejecutar la sentencia (json/xml/text según motor) o explica por qué no se puede.
- [x] Tests .NET (columnas/planificador/trial) y SPA (grilla, pasos, plan); `npm test` **79/79**, `dotnet test` **91+3**, builds OK, smoke SQLite E2E (columnas y plan), 412 claves `.resx`, 0 advertencias.
