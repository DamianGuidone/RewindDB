# Mapa: de `RewindDB.py` a arquitectura limpia

El archivo original tiene 6.189 líneas y 393 definiciones. No se copia: se relee el **comportamiento** y se reescribe. Esta tabla es el contrato de migración.

## Del monolito a las capas

| Clase / función original | Capa destino | Qué se hace |
| --- | --- | --- |
| `ScriptStatus`, `ConnectionStatus` | `Domain/Entities` | Enums puros, sin PyQt. |
| `ScriptFile` | `Domain/Entities/ScriptFile` | Estado, tiempos, mensajes y enlace a rollback. Sin `fullname` acoplado a filesystem: se guarda una ruta relativa. |
| `ScriptGroup` | `Domain/Entities/ScriptGroup` | Árbol de grupos con orden. `all_scripts`, `checked`, `count` pasan a métodos del aggregate. |
| `DeployProject` | `Domain/Entities/DeploymentProject` | Perfil, base, carpetas, enabled y `rollback_links`. Se agrega `ProviderId`. |
| `ConnectionProfile` | `Domain/Entities/ConnectionProfile` | Sin contraseña: el secreto se resuelve al ejecutar. Se agrega `ProviderId`. |
| `ExecutionPlan` (nuevo) | `Domain/Entities` | Orden de scripts + opciones: `CommitPerScript`, `StopOnFirstError`, `DryRun`, `IncludeRollbackOnFailure`. |
| `ExecutionReport` (nuevo) | `Domain/Entities` | Resultado por script y totales. Reemplaza los contadores del `ExecutionEngine`. |
| `RollbackPair` (nuevo) | `Domain/Entities` | Regla de emparejamiento por convención `_VOLVER`, antes dispersa en `rollback_filename` y `PairingService`. |
| `ConfigManager` | `Infrastructure/JsonSettingsStore` | Persistencia de opciones y última sesión en archivos del usuario. |
| `ProfileManager`, `ProjectManager` | `Infrastructure/JsonProjectRepository` | Carga y guardado. La lógica de "current" pasa al dominio. |
| `ScriptManager` | `Application/LoadScripts`, `ReorderScripts` + `Infrastructure/FileSystemScriptRepository` | Cargar recursivo, renombrar, mover, reordenar, check/uncheck/invertir. |
| `ConnectionBuilder` | `Infrastructure/PostgresProvider` (y otros) | El armado de cadena de conexión es responsabilidad del proveedor. |
| `SqlConnection` | `Infrastructure/IDbConnection` + proveedores | `connect`, `commit`, `rollback`, `list databases`, `verify`. |
| `SqlExecutor` | `Application/ExecuteScript` sobre `IDbProvider` | `execute_non_query`, `scalar`, `reader`, `batch`. `elapsed` y `rowcount` pasan al reporte. |
| `split_batches` | `IDbProvider.SplitStatements` | `GO` es sintaxis de un motor; en PostgreSQL se separa por `;` respetando comillas y `$$`. |
| `ExecutionEngine` | `Application/ExecutePlan`, `CancelExecution`, `ExecuteRollback` | Quitar `QObject`, señales y `QMutex`. Cancelación con `CancellationToken`. |
| `DeployWorker`, `RollbackWorker` | `Cli` / GUI | Los workers son adaptadores de concurrencia, no dominio. |
| `ProfileDialog`, `ProjectDialog`, `OptionsDialog` | GUI futura | Diálogos se reescriben contra casos de uso. |
| `ScriptsWidget`, `LogWidget`, `SqlEditor`, `ScriptEditorWidget`, `MinimapWidget`, `ScriptDiffWidget` | GUI futura (Avalonia) | Los conserva como features de UX. El diff usa un servicio de dominio puro. |
| `SQLHighlighter`, `DiffSQLHighlighter`, `DiffHighlighter`, `LineNumberArea` | GUI futura | Resaltado por proveedor: cada `IDbProvider` aporta palabras clave. |
| `EXECUTOR`, `SQL`, `CONFIG`, `SCRIPTS`, `ENGINE` globales | Inyección de dependencias | Se eliminan. Ningún caso de uso accede a un singleton. |

## Reglas de la reescritura

1. `Domain` no importa librerías de UI, de base de datos ni de sistemas de archivos.
2. Los casos de uso dependen sólo de interfaces (`IDbProvider`, `IScriptRepository`, `IProjectRepository`, `IProgressReporter`, `IClock`).
3. El proveedor decide: separación de sentencias, delimitadores, lista de bases y escritura del journal.
4. El dominio decide: orden, emparejamiento apply/rollback, rollback inverso, qué hacer ante un error.
5. Cancelación con `CancellationToken`, nunca con un flag global.
6. Journal de idempotencia en la base destino para no reaplicar lo que ya se aplicó.
7. `DryRun` calcula el plan y el rollback sin ejecutar nada.

## Deuda del original que NO se migra

- `parse_script_status` duplicado (líneas 435 y 560).
- `update_rollback_button_state` duplicado (líneas 5967 y 5990).
- Imports sin uso: `tracemalloc.start`, `unittest.result`, `deepcopy`, `QThread`, `QMutex` fuera de los workers.
- `from sys.databases` como sentencia suelta en el cuerpo del módulo.
- Conexión global reutilizada entre hilos (`QMutex` para proteger un recurso compartido).
- PyQt6 en clases que son pura lógica (`ExecutionEngine`).
- `pyodbc` y nombres de driver embebidos en el código de negocio.

## Presupuesto de rendimiento (confirmado)

Objetivos del primer release:

| Escenario | Objetivo |
| --- | --- |
| Cargar 5.000 scripts desde carpeta con árbol de grupos | < 2 s |
| Calcular plan + rollback (dry run) | < 500 ms |
| Aplicar 1.000 scripts con commit por script | < 60 s en motor local |
| Cancelación respondida | < 100 ms |

Cada caso de uso se mide con un test de rendimiento antes de optimizar. `IClock` es inyectable para hacer deterministas las mediciones unitarias.

## Extensiones incorporadas

### Nueve motores

`IDbProvider` tiene implementaciones para PostgreSQL, SQL Server, SQLite, MySQL, MariaDB, Oracle (PL/SQL), DuckDB, CockroachDB y Firebird. `DbProviderRegistry` los expone por id. Cada una define su separador de sentencias (`GO`, `;`, `DELIMITER`, `/`), su SQL del journal y sus capacidades. CockroachDB reutiliza el proveedor PostgreSQL por compartir protocolo.

### Repositorios y CLI

`FileSystemScriptRepository` carga el árbol de carpetas y empareja apply/rollback por sufijo `_VOLVER`. `JsonProjectRepository` persiste perfiles, proyectos y opciones sin contraseñas. La CLI expone `providers`, `plan`, `apply`, `rollback`, `trial` y `profiles` como `dotnet tool`.

`ProviderCapabilities.SupportsTransactionalDdl` es `false` para MySQL, MariaDB y Oracle: la herramienta avisa antes de ejecutar DDL en esos motores, porque no se puede tirar atrás.

### Modo prueba (`TrialService`)

Responde al requisito de "probar algo en la base y tirarlo atrás fácil":

1. `BeginAsync` abre sesión y transacción.
2. `ExecuteAsync` separa sentencias, devuelve filas de consultas y mantiene escrituras sin confirmar.
3. `CommitAsync` confirma; `RollbackAsync` descarta y cierra.
4. `RollbackAllAsync` revierte todas las sesiones abiertas al cerrar el proceso.

Los globales del monolito (`SQL`, `EXECUTOR`, `CONFIG`) se sustituyen por `TrialRegistry` en memoria.
