# ApplyDB v1

Reescritura limpia del programa recuperado en `ApplyDB.py`. Este directorio es **código nuevo**: el archivo original se conserva como referencia de comportamiento y no se modifica, se ejecuta ni se conecta a nada.

## Objetivo

Aplicar un conjunto ordenado de scripts a una base de datos **de forma segura**, con rollback emparejado, cancelación, journal de idempotencia y tiempos por script. Rápido para cualquier motor.

## Decisiones

- **Arquitectura limpia**: `Domain` → `Application` → `Infrastructure` → `Cli` (después, GUI).
- **Nueve motores**: PostgreSQL, SQL Server, SQLite, MySQL, MariaDB, Oracle (PL/SQL), DuckDB, CockroachDB y Firebird, todos detrás de `IDbProvider`.
- **Capacidades explícitas**: cada proveedor declara si su DDL es transaccional. MySQL, MariaDB y Oracle avisan que no se puede tirar atrás.
- **Modo prueba**: `TrialService` abre una transacción, ejecuta y muestra resultados (incluidas filas de `SELECT`), y permite confirmar o descartar con un comando. Al cerrar el proceso, lo no confirmado se revierte solo.
- **Sin datos reales ni nombres de cliente**: configuración en archivos del usuario, ejemplos sintéticos.
- **Licencia, `.gitignore`, tests y CI desde el primer commit.**

## Comportamiento heredado del programa original

Ver [`docs/MAPEO.md`](docs/MAPEO.md). En resumen: commit por script o transacción única, detener al primer error con rollback inverso, cancelación en caliente, timeouts configurables, emparejamiento apply/rollback, diff y reordenamiento.

## Estructura

```
src/
  ApplyDB.Domain/         Entidades y puertos. Sin dependencias de framework ni de BD.
  ApplyDB.Application/    Casos de uso.
  ApplyDB.Infrastructure/ Proveedores (9 motores), repositorios, journal.
  ApplyDB.Cli/            Comando dotnet tool: providers, plan, apply, rollback, trial, profiles.
docs/
  MAPEO.md                Mapa del monolito a las capas.
```

## Estado

Solución completa: `Domain`, `Application`, nueve motores, seis orígenes, repositorios, modo prueba, i18n, temas, **API con Swagger**, **Impact Preview + Undo** e **IA gratuita para rollbacks**. **40 tests pasando** (36 funcionales + 4 de rendimiento), build sin advertencias. Pendiente: deuda técnica, publicación y pruebas contra servicios reales — ver [`docs/COLA_EJECUCION.md`](docs/COLA_EJECUCION.md).

API: `dotnet run --project src/ApplyDB.Api` → Swagger UI en `/swagger` y OpenAPI en `/openapi/v1.json`.

Idioma: `APPLYDB_CULTURE=en` o `applydb help --culture en`. Tema: `ApplyDB.Ui` con `FluentTheme`; el servicio de tema es testeable sin UI.

Orígenes (`applydb source providers`): `azure-shelveset` (TFVC), `azure-git-pr`, `github-branch`, `github-pr`, `gitlab-mr` y `git-local` (offline, con LibGit2Sharp). Todos alimentan el mismo `ISourceChangeProvider` y terminan en `source <origen> use <id> --out <carpeta>` → `plan` → `apply`. Credenciales por variables de entorno, nunca en el repo.

Instalación local del tool:

```bash
dotnet pack src/ApplyDB.Cli/ApplyDB.Cli.csproj -c Release
dotnet tool install --global --add-source ./src/ApplyDB.Cli/bin/Release DamianGuidone.ApplyDB
applydb providers
```

Por defecto `trial` **descarta** la transacción; `--commit` la confirma explícitamente.
