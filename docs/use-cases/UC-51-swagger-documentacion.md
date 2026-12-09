# UC-51 — Documentar todos los endpoints en Swagger (OpenAPI presentable)

- **ID:** UC-51
- **Issue:** [#165](https://github.com/DamianGuidone/RewindDB/issues/165)
- **Rama:** `fix/swagger-documentacion` (desde `main`)
- **Estado:** Implementado el 2026-12-09 · Verificado contra `/openapi/v1.json` (35 operaciones) y en la UI `/swagger`

## Objetivo (pedido del usuario)

> «Vas a revisar cada método API y lo vas a documentar para que estén todos bien presentados en Swagger, porque ahora aparecen muy pelados.»

## Diagnóstico (medido sobre `/openapi/v1.json` actual)

Los 34 endpoints ya declaran `WithName`/`WithTags`/`WithSummary`/`Produces<OK>`, pero el documento generado está pelado:

- Sin **descripción** de operación (sólo el resumen de una línea): no se sabe qué toca/cambia, qué efectos secundarios tiene ni qué puede fallar.
- Respuestas **sólo 200** con descripción genérica «OK»: los `400` (ProblemDetails) y `404` reales de cada endpoint no existen en el documento.
- **Parámetros** de query/path (`path`, `folder`, `id`, `service`, `name`) sin descripción.
- **Esquemas DTO sin ninguna descripción**: cada propiedad es sólo `type`/`required` (p. ej. `ConnectionDto` no dice qué es `providerId` ni que el secreto nunca viaja).
- Sin **ejemplos** de request: probar un POST en Swagger exige inventar el JSON.
- **Tags** sin descripción e `info` sin licencia.

## Diseño

Sólo metadatos OpenAPI en la API; cero cambios de comportamiento, rutas o contratos (los tipos generados de la SPA no cambian):

1. **Operaciones**: `.WithDescription(...)` en los 34 endpoints (qué hace, efectos secundarios —journal, transacción de prueba, escritura en disco—, y notas de seguridad: secretos fuera del body, rutas sólo dentro de `AllowedRoots`).
2. **Respuestas de error tipadas**: `.Produces<ProblemDetails>(400)` donde el handler devuelve `Results.Problem/BadRequest`, y `(404)` donde devuelve `NotFound` (trials, undo, scripts/list/browse/content).
3. **Parámetros**: descripción de query/path en los endpoints con parámetros.
4. **Ejemplos de request**: JSON realista y seguro (SQLite `:memory:`, carpetas de ejemplo) en los POST/PUT con body, para que «Try it out» funcione sin inventar nada. Ejemplos y parámetros se aplican con un *operation transformer* central por `operationId` (el `WithOpenApi` por endpoint está obsoleto en .NET 10 y no aplica en este generador; verificado empíricamente).
5. **DTOs descritos**: el generador no lee ni comentarios XML ni `[Description]` (verificado empíricamente), así que las descripciones de tipos/propiedades se inyectan con un *schema transformer* (`OpenApiDocumentation.cs`). Sin warnings nuevos de compilación (puerta «build sin advertencias»).
6. **Documento**: `info` con licencia MIT y **tags con descripción** (Meta, Catalog, Plans, Execution, Impact, AI, Trials, Sources, Scripts) vía el transformer existente en `Program.cs`.

## Criterios de aceptación

- [x] `/openapi/v1.json` muestra descripción en las 35 operaciones, `400`/`404` documentados donde corresponden, parámetros descritos y ejemplos en los POST/PUT principales. (Conteo final: 35/35 con descripción, 23 con 400, 10 con 404, 19 ejemplos, 11/11 parámetros descritos.)
- [x] Los esquemas DTO tienen descripción en sus propiedades clave (al menos los contratos de request) y los tags aparecen agrupados con su texto en la UI de Swagger (`/swagger`). (181/196 propiedades y 52/53 tipos con descripción; el restante es `ProblemDetails` generado.)
- [x] Sin cambios de comportamiento: `dotnet test` y build **sin advertencias** en verde; tests de la SPA sin cambios de tipos (no se regenera `schema.d.ts` porque los contratos no cambian).
- [x] Verificación visual en `/swagger` (captura) y contra el JSON crudo.
