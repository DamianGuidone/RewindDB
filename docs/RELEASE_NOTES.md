# Release notes — v0.1.0

Borrador para el primer release público.

## Novedades

- Aplicador de scripts multi-motor con **9 motores**: PostgreSQL, SQL Server, SQLite, MySQL, MariaDB, Oracle, DuckDB, CockroachDB y Firebird.
- **6 orígenes de código**: shelvesets TFVC y PRs de Azure DevOps, ramas y PRs de GitHub, MRs de GitLab y diff de git local.
- **Modo prueba**: ejecutar sentencias y ver filas, con descarte por defecto y confirmación explícita.
- **Impact Preview + Undo**: avisos de DDL no reversible y escrituras sin `WHERE`, estimación de filas y deshacer con limpieza del journal.
- **Sugerencias de rollback con IA gratuita**: Ollama local por defecto y Gemini opt-in, siempre no verificadas.
- **CLI `rewind`** y **API con Swagger UI** (`/swagger`, `/openapi/v1.json`).
- **i18n** es-AR/en y **temas** claro, oscuro y alto contraste.
- Idempotencia mediante tabla `rewinddb_journal` y trazabilidad origen → script → ejecución → rollback.

## Verificación

- 40 tests (36 funcionales + 4 de rendimiento).
- Build sin errores ni advertencias.
- Auditoría de secretos en CI.
- `dotnet tool install -g DamianGuidone.RewindDB` y `rewind providers`.

## Limitaciones conocidas

- Los proveedores remotos se probaron con respuestas falsas; falta integración contra servicios reales.
- La GUI ya conecta orígenes, plan, diff/editor, preview, apply y trials, pero falta verificación manual en escritorio y pruebas de integración contra motores/orígenes reales.
- El proveedor Oracle usa términos no OSI: ver `docs/THIRD_PARTY_LICENSES.md`.

## Instalación

```bash
dotnet tool install --global DamianGuidone.RewindDB
rewind --help
```
