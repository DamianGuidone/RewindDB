# Manual de usuario de RewindDB

**Aplicá. Probá. Deshacé.**

Este manual explica cómo usar la herramienta en el día a día: desde instalarla hasta deshacer un script aplicado, pasando por el preview de impacto, la integración con Azure/GitHub/GitLab y las sugerencias de rollback con IA.

---

## 1. Qué hace RewindDB

RewindDB toma un conjunto de archivos `.sql`, arma un plan ordenado, te muestra el impacto **antes** de ejecutarlos, te deja probarlos dentro de una transacción y deshacerlos con una sola orden. No reemplaza a Flyway, DbUp ni Liquibase: ellos versionan migraciones; RewindDB trabaja sobre el **cambio de código** que tenés entre manos (un shelveset, una rama, un PR o una carpeta local).

Idea central: **toda ejecución es reversible salvo que el motor diga lo contrario**, y el programa te avisa cuando no lo es.

### Conceptos

| Concepto | Significado |
| --- | --- |
| **Motor** | Base de datos destino (PostgreSQL, SQL Server, SQLite, MySQL, MariaDB, Oracle, DuckDB, CockroachDB, Firebird) |
| **Origen** | De dónde salen los `.sql`: carpeta local, shelveset TFVC, rama/PR de GitHub o Azure, MR de GitLab, diff de git local |
| **Script** | Un archivo `.sql`. Su par de rollback se nombra con el sufijo `_VOLVER` |
| **Plan** | Lista ordenada de scripts + sus rollbacks emparejados |
| **Journal** | Tabla `rewinddb_journal` en la base destino: registra qué scripts ya se aplicaron (idempotencia) |
| **Trial** | Sesión de prueba: ejecuta y muestra resultados sin confirmar; por defecto se descarta |
| **Undo** | Deshace un script aplicado, ejecuta su rollback y borra la entrada del journal |

---

## 2. Instalación

### Requisitos

- .NET 10 SDK (para instalar el tool) o el paquete del release.
- Acceso de lectura al origen y permisos de ejecución/DDL en la base destino.

### Como dotnet tool

```bash
dotnet tool install --global DamianGuidone.RewindDB
rewind --help
```

### Desde el release

Descargar `DamianGuidone.RewindDB.0.1.0.nupkg` de https://github.com/DamianGuidone/RewindDB/releases y:

```bash
dotnet tool install --global --add-source ./carpeta-del-nupkg DamianGuidone.RewindDB
```

### Actualizar o desinstalar

```bash
dotnet tool update --global DamianGuidone.RewindDB
dotnet tool uninstall --global DamianGuidone.RewindDB
```

---

## 3. Primeros pasos

```bash
rewind help                 # ayuda en español
rewind help --culture en    # ayuda en inglés
rewind providers            # motores y si su DDL se puede tirar atrás
rewind source providers     # orígenes de código disponibles
```

`providers` muestra algo así:

```
mysql          MySQL              ; / DELIMITER  DDL NO reversible
postgresql     PostgreSQL         ;              DDL reversible
sql-server     SQL Server         GO             DDL reversible
...
```

---

## 4. Preparar los scripts

La convención es simple:

```
scripts/
  01_create_tabla.sql
  01_create_tabla_VOLVER.sql
  02_insertar_datos.sql
  02_insertar_datos_VOLVER.sql
  subgrupo/
    03_actualizar.sql
    03_actualizar_VOLVER.sql
```

- Los archivos `_VOLVER.sql` **no** se cuentan como scripts principales: se emparejan automáticamente.
- El orden es alfabético por carpeta y por archivo; podés renombrar con prefijos numéricos.
- `FileExplorer` carga de forma recursiva y respeta subgrupos.

Si no hay rollback para un script, el plan lo marca con `-` y el `undo` no podrá deshacerlo.

---

## 5. Flujo recomendado

### Paso 1 — Ver el plan

```bash
rewind plan --scripts ./scripts
```

Salida: orden, ruta, si está seleccionado, ruta de rollback y origen del cambio.

### Paso 2 — Ver el impacto

```bash
rewind preview --provider postgresql --server localhost --database db --scripts ./scripts
```

Muestra por sentencia:

- categoría (`Ddl`, `Read`, `Write`, `Other`),
- si es reversible en ese motor,
- filas estimadas (cuando puede derivar un `COUNT(*)`),
- avisos: DDL no reversible en MySQL/MariaDB/Oracle y escrituras sin `WHERE`.

`preview` **no ejecuta escrituras**.

### Paso 3 — Probar y descartar

```bash
rewind trial --provider postgresql --server localhost --database db \
  --script "SELECT count(*) FROM clientes;"
```

- Las consultas devuelven filas.
- Las escrituras quedan dentro de la transacción.
- **Por defecto se descarta.** Para confirmar: agregar `--commit`.

También podés leer el script desde un archivo:

```bash
rewind trial --provider sqlite --file ./consulta.sql
```

### Paso 4 — Aplicar

```bash
rewind apply --provider postgresql --server localhost --database db \
  --scripts ./scripts --stop-on-error
```

Opciones:

| Opción | Efecto |
| --- | --- |
| `--dry-run` | Calcula el plan pero no ejecuta |
| `--stop-on-error` | Se detiene en el primer error y revierte los scripts ya aplicados (si tienen rollback y el motor lo permite) |
| `--single-transaction` | Una sola transacción para todo el plan (en vez de commit por script) |
| `--user <usuario>` | Autenticación por usuario; la password se resuelve del entorno |

Cada script aplicado se registra en `rewinddb_journal`. Si se vuelve a ejecutar el mismo plan, esos scripts se omiten.

### Paso 5 — Deshacer

```bash
rewind undo --provider postgresql --server localhost --database db \
  --scripts ./scripts --journal 01_create_tabla.sql
```

Ejecuta el `_VOLVER.sql` emparejado, **borra la entrada del journal** y confirma. Después podés volver a aplicar ese script.

---

## 6. Traer scripts desde otros sistemas

Todos los orígenes terminan en una carpeta de `.sql`, así que luego usás los mismos comandos del flujo anterior.

### Azure DevOps — shelvesets TFVC

```bash
export REWINDDB_AZURE_ORG=mi-organizacion
export REWINDDB_AZURE_PAT=...        # scope vso.code

rewind source azure list
rewind source azure use <id-del-shelveset> --out ./scripts
```

### Azure DevOps — Pull Requests de Git

```bash
export REWINDDB_AZURE_PROJECT=MiProyecto

rewind source azure-pr list --project MiProyecto --repo MiRepo
rewind source azure-pr use <numero> --project MiProyecto --repo MiRepo --out ./scripts
```

### GitHub — ramas

```bash
export REWINDDB_GITHUB_TOKEN=...

rewind source github list --owner <o> --repo <r>
rewind source github use <rama> --owner <o> --repo <r> --base main --out ./scripts
```

### GitHub — Pull Requests

```bash
rewind source github-pr list --owner <o> --repo <r>
rewind source github-pr use <numero> --owner <o> --repo <r> --out ./scripts
```

### GitLab — Merge Requests

```bash
export REWINDDB_GITLAB_TOKEN=...
export REWINDDB_GITLAB_HOST=https://gitlab.com

rewind source gitlab list --project grupo/proyecto
rewind source gitlab use <numero> --project grupo/proyecto --out ./scripts
```

### Git local (sin red)

```bash
rewind source git list --path ./mi-repo
rewind source git use <rama> --path ./mi-repo --base main --out ./scripts
```

En todos los casos, cada script conserva su **origen** (`azure-shelveset:id`, `github-branch:owner/repo@base...head`, etc.) y aparece en el plan y en el reporte.

---

## 7. Sugerencias de rollback con IA

Es un extra **opcional**: sugiere el SQL inverso, pero **nunca lo aplica**. Toda sugerencia se marca como *no verificada* y requiere revisión humana.

### Ollama (gratuito, local, privado)

```bash
# Instalar Ollama desde https://ollama.com y bajar un modelo
ollama pull llama3.2

rewind rollback-suggest --script ./scripts/01_create_tabla.sql
```

Por defecto usa `http://localhost:11434` y el modelo `llama3.2`. Configurable con:

```bash
export REWINDDB_OLLAMA_ENDPOINT=http://localhost:11434
export REWINDDB_OLLAMA_MODEL=llama3.2
```

**El código no sale de tu máquina.**

### Gemini (capa gratuita, opt-in)

```bash
export REWINDDB_AI_KEY=...
export REWINDDB_AI_MODEL=gemini-2.5-flash

rewind rollback-suggest --script ./scripts/01_create_tabla.sql --ai-provider gemini
```

Antes de enviar, RewindDB **sanitiza** el script: quita comentarios y reemplaza literales de cadena por `'?'`. Aun así, revisá la sugerencia antes de usarla.

Si el modelo no puede revertirlo, responde `CANNOT_REVERSE` y la herramienta lo indica.

---

## 8. API y Swagger

```bash
dotnet run --project src/RewindDB.Api
```

| Recurso | Método | Qué hace |
| --- | --- | --- |
| `/api/health` | GET | Estado y cantidad de motores/orígenes |
| `/api/engines` | GET | Motores y capacidades |
| `/api/sources` | GET | Orígenes disponibles |
| `/api/plans` | POST | Calcula un plan |
| `/api/apply` | POST | Aplica un plan |
| `/api/rollback` | POST | Ejecuta rollbacks |
| `/api/trials` | POST | Abre una prueba |
| `/api/trials/{id}/execute` | POST | Ejecuta en la prueba y devuelve filas |
| `/api/trials/{id}/commit` | POST | Confirma |
| `/api/trials/{id}/rollback` | POST | Descarta |
| `/api/preview` | POST | Impacto sin escrituras |
| `/api/undo` | POST | Deshace por clave de journal |
| `/api/rollback-suggest` | POST | Sugerencia de rollback con IA |

Swagger UI: `/swagger`. Documento OpenAPI: `/openapi/v1.json`.

Ejemplo:

```bash
curl -X POST http://localhost:5036/api/preview \
  -H 'Content-Type: application/json' \
  -d '{"connection":{"providerId":"sqlite","server":"local","database":":memory:"},"scriptsFolder":"./scripts"}'
```

---

## 9. Idioma y tema

```bash
rewind help --culture en
export REWINDDB_CULTURE=en
```

La GUI web (SPA) se abre en la raíz de la API: `http://localhost:5036/`.
Es un shell tipo IDE: la barra de actividad usa iconos con tooltip, los paneles
son colapsables y redimensionables, y el manual completo está disponible dentro
de la app (icono de libro) y en [`docs/GUI_MANUAL.md`](GUI_MANUAL.md).
En la barra superior se cambia entre español e inglés y se activa el tema de
alto contraste; la preferencia se guarda en el navegador.

```bash
dotnet run --project src/RewindDB.Api
```

---

## 10. Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| `Falta REWINDDB_AZURE_PAT` | Falta la variable de entorno | Definirla con un PAT con scope `vso.code` |
| `Motor no soportado` | ID de motor mal escrito | Ver `rewind providers` y usar el ID exacto |
| `DDL NO reversible` | MySQL, MariaDB u Oracle | Usar `--preview` y no confiar en `--single-transaction` para DDL |
| `No hay un script aplicado con clave …` | La clave no coincide con `RelativePath` | Ver `rewind plan --scripts …` y copiar la ruta exacta |
| `Permiso denegado en rewinddb_journal` | El usuario no tiene permisos de DDL | Precrear la tabla `rewinddb_journal` en la base destino |
| Un script se omite al aplicar | Ya está en el journal | Usar `rewind undo` con su clave para poder reaplicarlo |
| El tool no se encuentra | PATH sin actualizar | Cerrar y abrir la terminal, o `dotnet tool list --global` |
| El modelo de IA no responde | Ollama apagado o modelo no descargado | `ollama serve` y `ollama pull llama3.2` |

---

## 11. Seguridad

- **Nunca** guardes tokens ni passwords en archivos del repo ni en el body de la API.
- Todas las credenciales se leen de variables de entorno: `REWINDDB_AZURE_PAT`, `REWINDDB_GITHUB_TOKEN`, `REWINDDB_GITLAB_TOKEN`, `REWINDDB_AI_KEY`.
- Los ejemplos usan datos sintéticos; no hay servidores ni nombres de clientes en el código.
- La CI ejecuta `scripts/audit-secrets.sh` y falla si detecta tokens o bases de datos trackeadas.

---

## 12. Glosario y referencias

- [README](../README.md) — resumen del proyecto.
- [Arquitectura y mapeo](MAPEO.md) — de dónde viene cada pieza.
- [Plan de integraciones](PLAN_INTEGRACIONES.md) — historia de las interacciones.
- [Cola de ejecución](COLA_EJECUCION.md) — qué queda pendiente.
- [Puertas de calidad](QUALITY_GATES.md) — CI y presupuestos.
- [Licencias de terceros](THIRD_PARTY_LICENSES.md) — incluye el aviso sobre Oracle.
- [Issues](https://github.com/DamianGuidone/RewindDB/issues) — seguimiento público.
