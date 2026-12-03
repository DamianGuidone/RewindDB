# Entornos Docker para probar los motores

`docker-compose.yml` levanta bases de datos locales para verificar RewindDB contra motores reales. Es un entorno de **desarrollo**, con contraseñas de ejemplo: no usar en producción.

SQLite y DuckDB funcionan en proceso (`:memory:` o archivo), así que no tienen contenedor.

## Servicios

| Servicio | Imagen | Puerto | Perfil compose | ID del motor | DDL reversible |
| --- | --- | --- | --- | --- | --- |
| postgres | `postgres:17-alpine` | 5432 | `postgres` | `postgresql` | Sí |
| sqlserver | `mcr.microsoft.com/mssql/server:2022-latest` | 1433 | `sqlserver` | `sql-server` | Sí, con excepciones |
| mysql | `mysql:8.4` | 3306 | `mysql` | `mysql` | No |
| mariadb | `mariadb:11.4` | 3307 | `mariadb` | `mariadb` | No |
| oracle | `gvenzl/oracle-xe:21-slim` | 1521 | `oracle` | `oracle` | No |
| cockroach | `cockroachdb/cockroach:latest-v24.1` | 26257 / 8080 | `cockroach` | `cockroachdb` | Sí, con limitaciones |
| firebird | `firebirdsql/firebird:5.0` | 3050 | `firebird` | `firebird` | Verificar |

## Arrancar

```bash
cp .env.example .env        # cambiar las contraseñas si querés

# Todos
docker compose --profile full up -d

# Uno solo
docker compose --profile postgres up -d postgres

# Con el script helper
bash scripts/dev-env.sh up
bash scripts/dev-env.sh up postgres
bash scripts/dev-env.sh status
bash scripts/dev-env.sh logs sqlserver
bash scripts/dev-env.sh down
bash scripts/dev-env.sh reset      # borra también los volúmenes
```

Los healthchecks permiten esperar a que cada motor esté listo antes de probar:

```bash
docker compose --profile full ps
```

## Conectarse desde la CLI

Las credenciales se leen de `REWINDDB_DB_USER` y `REWINDDB_DB_PASSWORD` (o del flag `--user` para el usuario; la password **nunca** se pasa por argumento).

```bash
export REWINDDB_DB_USER=rewind
export REWINDDB_DB_PASSWORD=change-me

# PostgreSQL
rewind providers
rewind preview --provider postgresql --server localhost --database rewind_test --scripts ./scripts
rewind apply   --provider postgresql --server localhost --database rewind_test --scripts ./scripts

# SQL Server (autenticación SQL)
rewind apply --provider sql-server --server localhost --database master \
  --user sa --scripts ./scripts --stop-on-error

# MySQL
rewind apply --provider mysql --server localhost --database rewind_test \
  --user root --scripts ./scripts

# MariaDB (puerto 3307)
rewind apply --provider mariadb --server localhost:3307 --database rewind_test \
  --user root --scripts ./scripts

# Oracle (EZCONNECT host:puerto/service)
rewind apply --provider oracle --server localhost:1521 --database XE \
  --user system --scripts ./scripts

# CockroachDB (modo inseguro del compose)
rewind apply --provider cockroachdb --server localhost --database rewind_test \
  --user rewind --no-encrypt --scripts ./scripts

# Firebird
rewind apply --provider firebird --server localhost --database rewind_test \
  --user SYSDBA --scripts ./scripts

# SQLite / DuckDB (sin contenedor)
rewind trial --provider sqlite --script "SELECT 1;"
rewind trial --provider duckdb  --script "SELECT 1;"
```

Para SQLite y DuckDB en modo archivo, pasar la ruta en `--database`.

## Qué probar en cada motor

1. `rewind plan --scripts ./scripts` — orden y emparejamiento `_VOLVER`.
2. `rewind preview ...` — avisos de DDL no reversible y escrituras sin `WHERE`.
3. `rewind trial --script "..."` — consultas con filas y descarte por defecto.
4. `rewind apply ...` — ejecución con journal.
5. `rewind undo ... --journal <clave>` — rollback y limpieza del journal.
6. Repetir `apply`: los scripts ya registrados se omiten.

## Journal y permisos

RewindDB crea la tabla `rewinddb_journal` en la base destino. Si el usuario no tiene permisos de DDL, precrearla:

```sql
CREATE TABLE rewinddb_journal (
  script_key varchar(400) PRIMARY KEY,
  applied_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

(Adaptar tipos al motor.)

## Tests de integración

Los tests de integración opcionales (issue #7 en GitHub) se habilitarán por variables de entorno y podrán apuntar a estos contenedores. Hoy la CI **no** los ejecuta: usa motores embebidos y respuestas falsas para los orígenes remotos.

## Seguridad

- `.env` está en `.gitignore`: nunca commitear contraseñas.
- `.env.example` sólo tiene valores de ejemplo (`change-me`).
- Los contenedores exponen puertos en `127.0.0.1` implícitamente en Docker Desktop; no publicarlos en internet.
