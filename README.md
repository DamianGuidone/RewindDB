# RewindDB

**Aplicá. Probá. Deshacé.**

[![CI](https://github.com/DamianGuidone/RewindDB/actions/workflows/ci.yml/badge.svg)](https://github.com/DamianGuidone/RewindDB/actions/workflows/ci.yml)
![.NET 10](https://img.shields.io/badge/.NET-10-512BD4)
![License: MIT](https://img.shields.io/badge/license-MIT-green)

Herramienta de línea de comandos y API para **aplicar scripts SQL a una base de datos y poder tirarlos atrás con una sola orden**. No compite con Flyway, DbUp ni Liquibase: ellos versionan migraciones; RewindDB trabaja con el **cambio de código** que tenés entre manos —un shelveset, una rama, un PR— y lo lleva a la base con preview, prueba y deshacer.

## Por qué existe

Prob una consulta, un `UPDATE` o un procedure directamente contra la base y después querés volver al estado anterior sin reconstruir nada a mano. Los motores no ayudan por igual: PostgreSQL y SQL Server revierten DDL, MySQL, MariaDB y Oracle no. RewindDB hace visible esa diferencia **antes** de ejecutar, y te deja un `undo` que además limpia el journal para que el script pueda reaplicarse.

## Funcionalidades

- **9 motores**: PostgreSQL, SQL Server, SQLite, MySQL, MariaDB, Oracle (PL/SQL), DuckDB, CockroachDB y Firebird.
- **6 orígenes de código**: shelvesets TFVC de Azure DevOps, PRs de Git de Azure, ramas y PRs de GitHub, MRs de GitLab y diff de git local (offline, con LibGit2Sharp).
- **Modo prueba**: `BeginAsync` abre una transacción, ejecuta sentencias y devuelve filas de `SELECT`; por defecto **descarta**, y `--commit` confirma explícitamente.
- **Impact Preview**: detecta DDL no reversible, escrituras sin `WHERE` y estima filas afectadas con `COUNT(*)` derivado.
- **Undo**: ejecuta el rollback emparejado, borra la entrada del journal y confirma. Trazabilidad completa: origen → script → ejecución → rollback → journal.
- **IA gratuita opcional**: Ollama local por defecto (sin clave, sin salida de datos) o Gemini con capa gratuita. La sugerencia de rollback **nunca se aplica sola** y se marca como no verificada.
- **Idempotencia**: tabla `rewinddb_journal` en la base destino; los scripts ya aplicados se omiten.
- **API con Swagger**: OpenAPI 3.1 en `/openapi/v1.json` y Swagger UI en `/swagger`.
- **Internacionalización**: español (es-AR, por defecto) e inglés, con `REWINDDB_CULTURE`.
- **GUI web**: SPA React servida por la API (también instalable como **PWA**), con idioma es/en en caliente y **tres temas** (Oscuro, Claro y Alto contraste). Docking real estilo Visual Studio: árbol de splits con grupos de pestañas arrastrables entre sí, bordes colapsables, menú contextual de pestaña, **ventanas flotantes** que entran y salen arrastrando (doble clic en el header para anclar) y presets de layout persistidos — una sola fila superior con la marca, el menú y las herramientas.
- **Rollback autogenerado desde la BD**: si un script no tiene rollback, se crea desde la definición vigente del objeto (o `DROP IF EXISTS` si es nuevo), como borrador revisable — individual o en lote desde el Plan. Y **diff contra la BD** para comparar un SP del archivo contra el aplicado, línea a línea.
- **Consola de pruebas estilo SSMS**: grilla de resultados con columnas reales (copiar TSV/CSV), **depuración por pasos** con breakpoints sobre la transacción de prueba y **planes de ejecución** sin ejecutar la sentencia.
- **Manual guiado integrado**: recorrido de aprendizaje con pasos numerados, consejos y capturas reales, desde el icono de libro o el botón `?` de cada panel.

## Capturas

<p align="center"><img src="docs/manual/manual-gui.png" alt="RewindDB: ventana principal con menú, barra de tareas, árbol de pestañas y editor Monaco" width="920"></p>
<p align="center"><em>Ventana principal: menú con marca y herramientas a la derecha (sin cabecera), barra de tareas, árbol de grupos de pestañas con el editor Monaco y barra de estado.</em></p>

<p align="center"><img src="docs/manual/manual-float.png" alt="Panel Ejecución flotando como ventana interna sobre la interfaz" width="920"></p>
<p align="center"><em>Ventana flotante interna: Ejecución desanclada sobre la app — se mueve, se redimensiona y vuelve a anclar con doble clic en su header.</em></p>

<p align="center"><img src="docs/manual/manual-first.png" alt="Consola de pruebas con grilla de resultados sobre SQLite en memoria" width="920"></p>
<p align="center"><em>Primera prueba reversible con grilla de resultados estilo SSMS (SQLite en memoria, sin servidor).</em></p>

> Más capturas (archivos, plan con rollbacks faltantes y ejecución) en el [sitio del proyecto](https://damianguidone.github.io/RewindDB/#interfaz) y en [`docs/GUI_MANUAL.md`](docs/GUI_MANUAL.md).

## Instalación

Desde el [Release](https://github.com/DamianGuidone/RewindDB/releases) (descargá el `.nupkg` adjunto):

```bash
dotnet tool install --global --add-source <carpeta-del-nupkg> DamianGuidone.RewindDB
rewind --help
```

Desde el código:

```bash
dotnet pack src/RewindDB.Cli/RewindDB.Cli.csproj -c Release
dotnet tool install --global --add-source ./src/RewindDB.Cli/bin/Release DamianGuidone.RewindDB
rewind --help
```

**Manual completo:** [`docs/MANUAL_USUARIO.md`](docs/MANUAL_USUARIO.md) — instalación, flujo paso a paso, orígenes, IA, API y solución de problemas.

**Mapa técnico en GitHub Pages:** https://damianguidone.github.io/RewindDB/ — arquitectura, motores, orígenes y funcionamiento interno de cada funcionalidad.

## Quickstart

```bash
# Motores y orígenes disponibles
rewind providers
rewind source providers

# Traer los .sql de un shelveset o de una rama a una carpeta
rewind source azure use <id> --out ./scripts
rewind source github use <rama> --owner <o> --repo <r> --out ./scripts

# Ver el orden del plan sin tocar la base
rewind plan --scripts ./scripts

# Ver impacto antes de aplicar
rewind preview --provider postgresql --server localhost --database db --scripts ./scripts

# Probar y descartar (por defecto)
rewind trial --provider sqlite --script "SELECT 1;"

# Aplicar con commit por script
rewind apply --provider postgresql --server localhost --database db --scripts ./scripts

# Deshacer un script aplicado
rewind undo --provider postgresql --server localhost --database db --scripts ./scripts --journal 01_create.sql

# Sugerencia de rollback (no verificada)
rewind rollback-suggest --script ./scripts/01_create.sql
```

### Entornos de prueba con Docker

```bash
cp .env.example .env
docker compose --profile full up -d
```

Siete motores contenedorizados para verificar funcionalidades. Guía completa en [`docs/DOCKER_ENVIRONMENTS.md`](docs/DOCKER_ENVIRONMENTS.md).

### API

```bash
dotnet run --project src/RewindDB.Api
# Swagger UI:  http://localhost:<puerto>/swagger
# OpenAPI:     http://localhost:<puerto>/openapi/v1.json
```

## Seguridad y privacidad

- Las credenciales **nunca** se guardan en el repositorio ni viajan en el body de la API: se resuelven de variables de entorno (`REWINDDB_AZURE_PAT`, `REWINDDB_GITHUB_TOKEN`, `REWINDDB_GITLAB_TOKEN`, `REWINDDB_AI_KEY`).
- Los scripts se sanitizan (literales y comentarios) antes de enviarlos a un proveedor de IA remoto. Ollama local es el valor por defecto y no envía nada a ningún servidor.
- Los ejemplos y capturas usan datos sintéticos. No hay nombres de clientes ni servidores internos en el código.

## Arquitectura

```
src/
  RewindDB.Domain          Entidades y puertos. Sin dependencias de framework ni de BD.
  RewindDB.Application     Casos de uso: planes, ejecución, trial, preview, undo, sugerencias.
  RewindDB.Infrastructure  Adaptadores: 9 motores, 6 orígenes, IA, i18n, persistencia.
  RewindDB.Cli             dotnet tool (`rewind`).
  RewindDB.Api             Minimal APIs + OpenAPI + Swagger UI.
  RewindDB.Web             SPA Vite + React + TypeScript (servida por la API).
tests/
  RewindDB.Tests           92 tests .NET (+3 de integración omitidos sin credenciales) y 145 de la SPA: dominio, motores, orígenes, rendimiento, localización, IA sin red y GUI.
```

El dominio no conoce React, Npgsql ni el proveedor de IA. Cada motor implementa `IDbProvider`; cada origen, `ISourceChangeProvider`; cada generador, `IRollbackGenerator`.

## Estado del proyecto

Ver [`docs/COLA_EJECUCION.md`](docs/COLA_EJECUCION.md): qué está cerrado y qué queda en cola.
El mapa del monolito original está en [`docs/MAPEO.md`](docs/MAPEO.md) y el plan de integraciones en [`docs/PLAN_INTEGRACIONES.md`](docs/PLAN_INTEGRACIONES.md).

## Contribuir

- Issues: usar las plantillas de `.github/ISSUE_TEMPLATE/`. El borrador de pendientes está en [`docs/ISSUES_BORRADOR.md`](docs/ISSUES_BORRADOR.md).
- PRs: completar `.github/pull_request_template.md` y correr `dotnet build` + `dotnet test`.
- Setup completo del repositorio (labels, milestones, Projects, protección de `main`): [`docs/GITHUB_SETUP.md`](docs/GITHUB_SETUP.md).

## Licencia y seguridad

MIT — ver [LICENSE](LICENSE) y el detalle de dependencias en [`docs/THIRD_PARTY_LICENSES.md`](docs/THIRD_PARTY_LICENSES.md). El proveedor Oracle usa términos no OSI: revisar ese documento antes de redistribuir.

La CI ejecuta `scripts/audit-secrets.sh`, que falla si hay tokens o bases de datos trackeadas.

## Release

La última versión publicada es **v0.2.0** en [GitHub Releases](https://github.com/DamianGuidone/RewindDB/releases) (el paquete `.nupkg` va adjunto en cada release). El resumen inicial de la v0.1.0 quedó en [`docs/RELEASE_NOTES.md`](docs/RELEASE_NOTES.md).
