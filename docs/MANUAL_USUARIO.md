# Manual de usuario de RewindDB

**Aplicá. Probá. Deshacé.**

Guía completa de la herramienta: instalación, CLI, GUI tipo IDE, API, los nueve motores, los seis orígenes, IA opcional, seguridad, reversibilidad y solución de problemas. Los ejemplos usan datos sintéticos; nunca credenciales reales.

---

## 1. Qué hace RewindDB

RewindDB toma un conjunto de archivos `.sql`, arma un plan ordenado, muestra el impacto **antes** de ejecutarlos, permite probarlos dentro de una transacción y deshacerlos con una orden. No reemplaza a Flyway, DbUp ni Liquibase: ellos versionan migraciones; RewindDB trabaja sobre el **cambio de código** que tenés entre manos (una carpeta local, una rama, un PR, un MR o un shelveset).

Idea central: **toda ejecución es reversible salvo que el motor diga lo contrario**, y el programa te avisa cuando no lo es.

### 1.1 Conceptos

| Concepto | Significado |
| --- | --- |
| **Motor** | Base de datos destino. Hay nueve: PostgreSQL, SQL Server, SQLite, MySQL, MariaDB, Oracle, DuckDB, CockroachDB y Firebird. |
| **Origen** | De dónde salen los `.sql`: carpeta local, shelveset TFVC, rama/PR de GitHub o Azure DevOps, MR de GitLab o diff de git local. |
| **Script** | Archivo `.sql`. Su par de rollback se nombra con el sufijo `_VOLVER`. |
| **Plan** | Lista ordenada de scripts seleccionados + sus rollbacks emparejados. |
| **Journal** | Tabla `rewinddb_journal` en la base destino: registra qué scripts ya se aplicaron (idempotencia). |
| **Preview** | Estimación de impacto: categorías, reversibilidad, filas y avisos. No escribe. |
| **Trial** | Sesión de prueba: ejecuta sentencias y devuelve filas/errores dentro de una transacción. Por defecto se descarta. |
| **Undo** | Deshace un script aplicado, ejecuta su rollback y borra su entrada del journal. |
| **AllowedRoots** | Raíces del sistema de archivos que la API puede leer/escribir. |

### 1.2 Superficies de uso

| Superficie | Para qué sirve | Cómo arrancar |
| --- | --- | --- |
| **CLI `rewind`** | Automatización, scripts, terminal | Desde el `.nupkg` del [Release](https://github.com/DamianGuidone/RewindDB/releases) (ver §2.2) |
| **API HTTP** | Integraciones y backend de la GUI | `dotnet run --project src/RewindDB.Api` |
| **GUI web (SPA)** | Trabajo diario, editor, pruebas | Abrir `http://localhost:5036/` con la API corriendo (instalable como PWA desde el navegador) |

Las tres comparten los mismos casos de uso de `Application`; no hay lógica de negocio duplicada.

---

## 2. Instalación y arranque

### 2.1 Requisitos

- .NET 10 SDK.
- Node 24 si vas a compilar la SPA desde el código.
- Permisos de DDL sobre la base destino (para crear/consultar `rewinddb_journal`).
- Para IA local, Ollama; para IA remota opcional, una clave de Gemini.

### 2.2 CLI como dotnet tool

Desde el paquete de la última release (adjunto `.nupkg` en [GitHub Releases](https://github.com/DamianGuidone/RewindDB/releases)):

```bash
dotnet tool install --global --add-source ./carpeta-del-nupkg DamianGuidone.RewindDB
rewind help
rewind help --culture en
```

> La publicación en **nuget.org** está en preparación (paso manual del autor, requiere su API key); hasta entonces, instalá desde el `.nupkg` del Release o desde el código (abajo).

Actualizar / desinstalar:

```bash
dotnet tool update --global DamianGuidone.RewindDB
dotnet tool uninstall --global DamianGuidone.RewindDB
```

### 2.3 API y GUI desde el código

```bash
# 1) compilar la SPA (genera src/RewindDB.Web/dist)
cd src/RewindDB.Web && npm ci && npm run build && cd ../..

# 2) compilar la API: el target CopyWebDistToWwwroot copia dist/ a wwwroot
dotnet build RewindDB.slnx

# 3) arrancar
dotnet run --project src/RewindDB.Api
```

- Swagger UI: `http://localhost:5036/swagger`
- OpenAPI 3.1: `http://localhost:5036/openapi/v1.json`
- GUI: `http://localhost:5036/`
- Para desarrollo con Vite: `npm run dev` en `src/RewindDB.Web` (proxy a `REWINDDB_API`, por defecto `http://localhost:5036`).

---

## 3. Configuración

Todas las credenciales se leen del **entorno**; nunca se guardan en archivos ni viajan en el body de la API.

| Variable | Uso | Valor por defecto |
| --- | --- | --- |
| `REWINDDB_CULTURE` | Idioma de mensajes CLI/API (`es-AR`, `en`) | `es-AR` |
| `REWINDDB_DB_USER` / `REWINDDB_DB_PASSWORD` | Usuario/password de la base destino | vacío |
| `REWINDDB_AZURE_ORG` / `REWINDDB_AZURE_PAT` | Azure DevOps (shelvesets y PR) | — |
| `REWINDDB_AZURE_PROJECT` / `REWINDDB_AZURE_REPOSITORY` | PR de Azure Git | — |
| `REWINDDB_GITHUB_TOKEN` | GitHub (ramas y PR) | — |
| `REWINDDB_GITHUB_OWNER` / `REWINDDB_GITHUB_REPO` / `REWINDDB_GITHUB_BASE` | Valores por defecto de GitHub | — |
| `REWINDDB_GITLAB_TOKEN` / `REWINDDB_GITLAB_HOST` / `REWINDDB_GITLAB_PROJECT` | GitLab MR | `https://gitlab.com` |
| `REWINDDB_GIT_PATH` / `REWINDDB_GIT_BASE` | Repositorio git local y rama base | `main` |
| `REWINDDB_OLLAMA_ENDPOINT` / `REWINDDB_OLLAMA_MODEL` | IA local | `http://localhost:11434`, `llama3.2` |
| `REWINDDB_AI_KEY` / `REWINDDB_AI_MODEL` | Gemini (opt-in) | `gemini-2.5-flash` |
| `RewindDB__AllowedRoots__0`, `__1`, … | Raíces permitidas para archivos en la API | Sin configurar: las **unidades locales fijas** de la máquina (+ CWD y temporal), pensado para `localhost`. Restringí antes de exponer la API fuera de la máquina |
| `RewindDB__TrialSweepSeconds` | Frecuencia del worker de expiración | `30` |
| `RewindDB__TrialIdleMinutes` | Inactividad máxima de un trial | `5` |
| `REWINDDB_API` | Destino del proxy Vite en desarrollo | `http://localhost:5036` |

Ejemplo:

```bash
export REWINDDB_CULTURE=en
export REWINDDB_DB_USER=app_user
export REWINDDB_DB_PASSWORD='...'
export RewindDB__AllowedRoots__0=/home/dev/scripts
```

La GUI guarda en `localStorage`: idioma, tema (oscuro/claro/alto contraste), carpeta/motor/base, selección y orden de scripts, preferencias del editor, historial, onboarding y el **layout completo** (`rewinddb.layout.v2`: árbol de grupos y tamaños, pestañas cerradas, barra de tareas y flotantes). **Nunca guarda contraseñas**; los tokens de orígenes pegados en la GUI viven sólo en la memoria del proceso de la API (ver §8).

---

## 4. Preparar los scripts

Convención:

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

- Los archivos `_VOLVER.sql` **no** cuentan como scripts principales: se emparejan automáticamente.
- El orden base es alfabético por carpeta y archivo; usá prefijos numéricos para controlarlo. En la GUI, el orden en el panel **Trabajo** es tuyo: se reordena arrastrando filas (o con ↑/↓), persiste entre sesiones y lo respetan plan, preview, apply y rollback.
- La carga es recursiva y respeta subgrupos.
- Un script sin rollback aparece en la lista de Trabajo, pero `undo` no podrá deshacerlo.
- En la GUI podés desmarcar scripts: `selectedPaths` viaja a la lista de trabajo, el preview y el apply, así que **sólo se ejecuta lo seleccionado**.

---

## 5. CLI: referencia completa

| Comando | Qué hace |
| --- | --- |
| `rewind help [--culture en]` | Ayuda y uso general |
| `rewind providers` | Lista motores, capacidades y si el DDL es reversible |
| `rewind plan --scripts <carpeta>` | Muestra orden, selección, rollback y origen |
| `rewind preview ...` | Impacto sin escrituras |
| `rewind trial ...` | Ejecuta en transacción; por defecto descarta |
| `rewind apply ...` | Aplica el plan y escribe el journal |
| `rewind rollback ...` | Ejecuta los rollbacks en orden inverso |
| `rewind undo ... --journal <clave>` | Deshace un script aplicado y limpia el journal |
| `rewind rollback-suggest --script <archivo>` | Sugerencia de rollback con IA |
| `rewind profiles [--folder <carpeta>]` | Perfiles guardados |
| `rewind source providers` | Lista los seis orígenes |
| `rewind source <origen> list|use ... --out <carpeta>` | Trae `.sql` de un origen |

Opciones comunes de `apply`:

| Opción | Efecto |
| --- | --- |
| `--dry-run` | Calcula el plan pero no ejecuta |
| `--stop-on-error` | Se detiene en el primer error y revierte lo aplicado |
| `--single-transaction` | Una transacción para todo el plan (en vez de commit por script) |
| `--user <usuario>` | Autenticación por usuario; password desde `REWINDDB_DB_PASSWORD` |
| `--login-timeout <segundos>` | Timeout de conexión/login al motor |
| `--query-timeout <segundos>` | Timeout de cada consulta |

### 5.1 Ejemplos

```bash
rewind providers
rewind source providers
rewind plan --scripts ./scripts
rewind preview --provider postgresql --server localhost --database db --scripts ./scripts
rewind trial --provider postgresql --server localhost --database db \
  --script "SELECT count(*) FROM clientes;"
rewind trial --provider sqlite --file ./consulta.sql --commit
rewind apply --provider postgresql --server localhost --database db \
  --scripts ./scripts --stop-on-error
rewind rollback --provider postgresql --server localhost --database db --scripts ./scripts
rewind undo --provider postgresql --server localhost --database db \
  --scripts ./scripts --journal 01_create_tabla.sql
```

Cada script aplicado se registra en `rewinddb_journal`; volver a ejecutar el mismo plan omite los ya aplicados. Para reaplicar, primero `undo`.

---

## 6. GUI tipo IDE

La GUI es un shell de trabajo **tipo escritorio y totalmente acomodable** (docking estilo Visual Studio): una sola fila superior con la marca, el menú principal (Archivo, Editar, Ver, Ejecutar, Herramientas, Ayuda; misma fuente de comandos que la paleta) y las herramientas a la derecha, barra de tareas personalizable, y un **árbol de grupos de pestañas** con splits arrastrables donde cada panel es una pestaña movible — el editor Monaco vive en su grupo central con tabs de documentos —, ventanas flotantes internas y barra de estado. Todo el layout (árbol, tamaños, pestañas cerradas, barra de tareas y flotantes) **persiste entre sesiones** en el navegador (`rewinddb.layout.v2`) y un panel oculto vuelve exactamente como estaba al mostrarlo. Guía detallada: [`docs/GUI_MANUAL.md`](GUI_MANUAL.md).

### 6.1 Resumen visual

| Zona | Función |
| --- | --- |
| Barra de tareas | Accesos icono+etiqueta que muestran/ocultan cada panel y lanzan comandos frecuentes; personalizable (agregar, quitar, reordenar; presets Mínima/Trabajo/Completa). |
| Menú principal | Primera fila (sin cabecera separada): la marca `RewindDB` abre la fila, siguen Archivo · Editar · Ver · Ejecutar · Herramientas · Ayuda (mnemónicos `Alt+letra`, checks de visibilidad en **Ver** y atajos visibles) y a la derecha viven paleta, manual, idioma y tema. Comparte comandos con la paleta `Ctrl+Shift+P`. |
| Barra de actividad | Iconos con tooltip: archivos, orígenes, trabajo, snippets, conexión, editor, ejecución, prueba e historial. El último abre el manual. |
| Árbol de grupos | Cada panel es una **pestaña** en un grupo; los grupos se separan con splits arrastrables. Por defecto: explorador a la izquierda (Archivos, Orígenes, Snippets, Conexión, Historial), editor al centro con Ejecución y Consola debajo, y Trabajo a la derecha. Detalle, Preview, IA y Consola nacen cerradas y se abren desde Ver/barra de tareas o solas al ejecutar desde el editor. |
| Editor (al centro) | Monaco a todo el alto disponible, con diff, minimapa y resaltado por motor; tabs de documentos con borrador propio. Guardá con `Ctrl+S`. |
| Barra de estado | Motor, base, selección, estado de guardado, idioma y escudo de seguridad. |

### 6.2 Personalizar el layout

Nada de esto requiere recargar ni reconfigurar: cada gesto persiste al instante en el layout versionado.

- **Mover pestañas entre grupos:** arrastrá la pestaña — al **centro** de un grupo queda como pestaña ahí; a un **borde** parte el área y crea un grupo nuevo al lado (las guías en rectángulo muestran el resultado antes de soltar). Reordenar dentro del grupo es el mismo gesto. El contenido conserva su estado al moverse.
- **Splits:** arrastrá los divisores entre grupos para redimensionarlos; las proporciones persisten.
- **Bordes colapsables:** clic derecho en una pestaña → *Mover al borde …* la deja como tira plegada en ese borde; desde la tira podés arrastrarla de vuelta a un grupo o hacerle clic para desplegarla. (Soltar en el borde de la ventana crea un grupo nuevo entero, no la tira.)
- **Alternar paneles:** la barra de actividad, la barra de tareas y el menú **Ver** abren/cierran/activan la pestaña de cada panel; una pestaña cerrada no pierde su lugar: al reabrirla vuelve a su grupo.
- **Presets y restablecer:** en **Ver** (o la paleta): *Preset de layout: Secuencia* (flujo completo), *Escritura* (editor protagonista: Trabajo e inferiores cerrados, detalle abierto) y *Ejecución* (Trabajo + Preview/IA + Ejecución + Consola abiertos). *Restablecer layout* vuelve a los valores por defecto tras confirmar.
- **Ventanas flotantes:** el botón flotar del header del grupo (o *Desanclar* en el menú contextual de la pestaña) desancla el panel como ventana interna sobre la app; se mueve arrastrando su header y se redimensiona desde la esquina inferior derecha, sin salirse del área de trabajo. Al tocar o enfocar una ventana, pasa **al frente** (con borde de acento). **Doble clic en su header**, arrastrarla a un grupo o *Anclar panel* en su menú la devuelve como pestaña a su grupo.
- **Apariencia:** el selector **Tema** de la derecha alterna **Oscuro / Claro / Alto contraste** y persiste (el claro es papel suave, sin blanco puro); las pestañas y los divisores del árbol tienen foco visible navegable por teclado.

### 6.3 Flujo en la GUI

1. **Archivos locales:** las raíces permitidas se muestran siempre. Pulsá *Explorar* para navegar el árbol de carpetas permitidas y elegir una carpeta (se lista sola), o escribila y pulsá *Listar archivos*. La API devuelve la ruta canónica y los `.sql` con su rollback. Marcá los scripts y pulsá *Usar selección*. Sin configuración, el explorador recorre las **unidades locales** de la máquina donde corre la API (el proceso es local, en `localhost`); si definiste `RewindDB__AllowedRoots__0`, sólo esas raíces (fuera de ellas verás el error 400).
2. **Trabajo:** la lista de archivos que se está trabajando, en su orden de ejecución. Elegí la carpeta de scripts y pulsá **Cargar archivos**: aparecen agrupados por carpeta, con nombre, número, casilla de inclusión y estado del rollback (`con rollback` / `sin rollback` / `borrador listo`). Podés desmarcar los que no van y reordenar arrastrando ⠿ o con ↑/↓. La carpeta de rollbacks en disco es opcional y vive colapsada en *Carpeta de rollbacks (opcional)*. Si falta un rollback, **Generar** lo crea desde la definición vigente en la BD —individual o en lote con **Generar rollbacks faltantes (n)**— y **Guardar generados (n)** persiste los `*_VOLVER.sql` sólo tras tu clic; el borrador se revisa en la vista **Rollback** del editor.
3. **Conexión:** el panel muestra sólo la conexión activa —elegí un **perfil guardado** o un **proyecto** y mirá el resumen (motor · servidor/base)—, más las pruebas rápidas **SQLite/DuckDB en memoria** para una primera prueba sin servidor. Para crear, probar, guardar o eliminar conexiones, perfiles y proyectos, pulsá **Gestionar conexiones…**: se abre un diálogo aparte con el formulario completo del motor (**Probar conexión**), *Guardar perfil como* → **Guardar perfil** (queda en *Perfiles guardados* con Usar/Eliminar) y, si aplica, el proyecto con su perfil y carpetas de scripts/rollback/logs → **Guardar proyecto**. Todo se guarda en `%AppData%\RewindDB` **sin contraseñas**.
4. **Snippets (opcional):** abrí la vista *Snippets*, elegí un fragmento del motor activo (versión, tablas, columnas o crear+rollback) y pulsá **Insertar en el editor**.
5. **Editor:** seleccioná un script (se abre en su tab) o escribí en el **Borrador SQL**; editá y guardá. La vista alterna **Script | Rollback** (el mismo editor edita el `*_VOLVER.sql`). La comparación tiene tres modos: *Editor*, *Diff vs rollback* y *Diff vs BD* —este último trae la definición vigente del objeto (SP/función/vista/trigger) desde la base para ver qué cambia, con **Usar original como rollback**—. Con texto seleccionado podés **Ejecutar selección** (sólo ese fragmento, en la consola de pruebas) o **Rollback con selección** (crea el borrador con el fragmento o lo agrega al existente).
6. **Ejecución:** *Analizar impacto* es sólo lectura; *Aplicar plan…* pide confirmación y muestra el resumen; rollback y undo también.
7. **Prueba:** la consola ejecuta SQL en una transacción reversible y muestra una **grilla estilo SSMS** por consulta (nombres de columna reales, `NULL`, conteo/tiempo, copiar TSV/CSV). En las consultas de lectura, **Ver plan** calcula el plan de ejecución **sin ejecutar** la sentencia (JSON en PostgreSQL/MySQL/DuckDB, XML en SQL Server, texto en SQLite). La **depuración por pasos** pausa por sentencia: breakpoints, *Paso*, *Continuar* hasta el breakpoint y *Detener y descartar* (el paso es por sentencia; dentro de un SP el cuerpo es atómico). Cerrá con *Confirmar* o *Descartar*.
8. **Historial:** cada ejecución se registra; *Repetir* restaura la configuración.

### 6.4 Atajos

| Atajo | Acción |
| --- | --- |
| `Ctrl+S` | Guardar script (o rollback si hay borrador de IA) |
| `Ctrl+Shift+P` | Paleta de comandos |
| `Alt+1…8` | Saltar al panel indicado |
| `Alt+letra` | Abrir un menú (A Archivo · E Editar · V Ver · X Ejecutar · H Herramientas · Y Ayuda) o ejecutar su ítem con el mismo mnemónico |
| `Ctrl+Supr` | Cerrar la pestaña enfocada |
| `Esc` | Cerrar diálogos, menús y el menú contextual de pestaña |
| Flechas sobre un divisor enfocado | Redimensionar el split del árbol |

### 6.5 Manual integrado

Está disponible desde el icono de libro a la derecha del menú, el último icono de la barra de actividad, la paleta de comandos y el botón **?** de cada panel (abre el manual ya en la sección de ese panel). Está pensado como **recorrido guiado** para quien abre el programa por primera vez: orden de aprendizaje (primera prueba → archivos → flujo → reversibilidad → seguridad → interfaz → referencia), **pasos numerados**, un **consejo** destacado por sección, **capturas reales** de la interfaz y navegación *Anterior/Siguiente* con progreso. Este documento es la referencia extendida; la guía visual paso a paso está en [`docs/GUI_MANUAL.md`](GUI_MANUAL.md).

---

## 7. Motores soportados

`rewind providers` muestra la lista exacta. Capacidades relevantes:

| Motor | ID | Terminador | DDL transaccional |
| --- | --- | --- | --- |
| PostgreSQL | `postgresql` | `;` | sí |
| SQL Server | `sql-server` | `GO` | sí |
| SQLite | `sqlite` | `;` | sí |
| MySQL | `mysql` | `;` / `DELIMITER` | **no** |
| MariaDB | `mariadb` | `;` / `DELIMITER` | **no** |
| Oracle | `oracle` | `/` ; | **no** |
| DuckDB | `duckdb` | `;` | sí |
| CockroachDB | `cockroachdb` | `;` | sí |
| Firebird | `firebird` | `;` | sí (versiones modernas) |

Si el DDL no es reversible, `preview` y la GUI lo avisan. `--single-transaction` **no** protege CREATE/ALTER/DROP en esos motores: usá un rollback explícito.

---

## 8. Orígenes de código

Hay seis orígenes. Todos terminan en una carpeta de `.sql` y conservan metadatos de origen visibles en el plan y el reporte.

| Origen | Comando | Variables / opciones |
| --- | --- | --- |
| Azure shelvesets | `rewind source azure list|use <id> --out <carpeta>` | `REWINDDB_AZURE_ORG`, `REWINDDB_AZURE_PAT` |
| Azure Git PR | `rewind source azure-pr list|use <n> --project P --repo R --out …` | `REWINDDB_AZURE_PROJECT`, `REWINDDB_AZURE_REPOSITORY`, `REWINDDB_AZURE_ORG`, `REWINDDB_AZURE_PAT` |
| GitHub rama | `rewind source github use <rama> --owner O --repo R --base main --out …` | `REWINDDB_GITHUB_TOKEN`, owner/repo/base |
| GitHub PR | `rewind source github-pr use <n> --owner O --repo R --out …` | `REWINDDB_GITHUB_TOKEN` |
| GitLab MR | `rewind source gitlab use <n> --project grupo/proyecto --out …` | `REWINDDB_GITLAB_TOKEN`, `REWINDDB_GITLAB_HOST`, `REWINDDB_GITLAB_PROJECT` |
| Git local | `rewind source git use <rama> --path ./repo --base main --out …` | `REWINDDB_GIT_PATH`, `REWINDDB_GIT_BASE` |
| **Carpeta local (GUI)** | Panel *Archivos locales* | Rutas dentro de `AllowedRoots` |

Ejemplos:

```bash
rewind source azure list
rewind source azure use 123456 --out ./scripts

rewind source github list --owner mi-org --repo mi-repo
rewind source github use feature/nuevo --owner mi-org --repo mi-repo --base main --out ./scripts

rewind source gitlab use 42 --project grupo/proyecto --out ./scripts
rewind source git list --path ./mi-repo
```

En la GUI, el panel *Orígenes remotos* usa los mismos proveedores con opciones estructurales (`owner`, `repository`, `baseRef`, `project`, `host`, `path`, `organization`) y materializa en una carpeta permitida. La sección *Conexiones* muestra el estado de cada servicio y permite pegar un token (PAT), probarlo contra el servicio y dejarlo activo **sólo en la memoria del servidor** (con *Quitar de la sesión* se borra); las variables de entorno de la tabla siguen funcionando como respaldo. Git local no se loguea: su prueba valida que la ruta sea un repositorio git. Los tokens nunca se persisten en disco ni se devuelven al navegador.

### 8.1 Cómo obtener el token de cada servicio

RewindDB **sólo lee** (lista ramas/shelvesets/MRs y descarga sus `.sql`): pedí siempre el alcance mínimo de lectura. En los tres servicios el valor se muestra **una sola vez** al crearlo: copialo en el momento y guardalo en tu gestor de contraseñas. Después lo pegás en la tarjeta del servicio (sección *Conexiones* de la GUI → **Probar conexión**) o lo dejás en la variable de entorno correspondiente.

> **Seguridad:** un token equivale a una contraseña de tu cuenta, limitada a sus alcances. No lo commitees, no lo compartas por chat ni en capturas, y revocálo/rotálo desde la misma página de creación si salió de tu control. Usá un token por herramienta y la expiración más corta que te resulte práctica.

#### GitHub (ramas y Pull Requests)

Token **fine-grained** (recomendado):

1. En GitHub: avatar → **Settings** → **Developer settings** (barra izquierda) → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**. Atajo: `https://github.com/settings/personal-access-tokens/new`
2. **Token name:** `RewindDB (lectura)`. **Expiration:** elegí una fecha (la organización puede limitar el máximo).
3. **Resource owner:** tu usuario o la organización dueña de los repositorios que vas a leer.
4. **Repository access:** *Only select repositories* y elegí sólo los repos que RewindDB va a consultar.
5. **Permissions → Repository permissions:** `Contents = Read-only` (imprescindible: ramas, comparación y archivos) y, sólo si usás el origen *GitHub PR*, `Pull requests = Read-only`. `Metadata` queda en *Read-only* automáticamente.
6. **Generate token**, copiá el valor (`github_pat_…`) de inmediato.
7. Pegalo en la tarjeta **GitHub** de la GUI y pulsá **Probar conexión** (debe decir *Conectado como \<tu-usuario\>*), o exportá `REWINDDB_GITHUB_TOKEN`.

Alternativa clásica (sólo si tu organización no admite fine-grained o necesitás todos tus repos): *Personal access tokens → Tokens (classic) → Generate new token (classic)* con el alcance **`repo`**. Es mucho más amplio: preferí el fine-grained. Si la organización usa SSO (SAML), autorizá el token desde la configuración de la organización. Detalle oficial: <https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens>

#### Azure DevOps (shelvesets TFVC y Git Pull Requests)

1. Entrá a tu organización: `https://dev.azure.com/<tu-organizacion>` (ese subdominio es el valor de *Organización* en la GUI y de `REWINDDB_AZURE_ORG`). Necesitás acceso **Basic** (un usuario Stakeholder no puede usar la API de código).
2. Avatar → **User settings** → **Personal access tokens** → **New Token**. Atajo: `https://aex.dev.azure.com/<tu-organizacion>/_usersSettings/tokens`
3. **Name:** `RewindDB (lectura)`. **Organization:** tu organización (token *org-scoped*; evitá los globales).
4. **Expiration:** la más corta práctica (p. ej. 90 días).
5. **Scopes:** *Show all scopes* → marcá sólo **Code = Read**. Ese alcance cubre tanto los shelvesets TFVC como los Pull Requests Git en lectura.
6. **Create**, copiá el token de inmediato.
7. Pegalo en la tarjeta **Azure DevOps** de la GUI junto con la *Organización* y pulsá **Probar conexión**, o exportá `REWINDDB_AZURE_PAT` (y `REWINDDB_AZURE_ORG`).

Detalle oficial: <https://learn.microsoft.com/en-us/azure/devops/organizations/accounts/use-personal-access-tokens-to-authenticate>

#### GitLab (Merge Requests)

1. En GitLab: avatar → **Edit profile** → **Access** → **Personal access tokens**. Atajo en gitlab.com: `https://gitlab.com/-/user_settings/personal_access_tokens` (en una instancia propia, la misma ruta sobre tu host, p. ej. `https://gitlab.ejemplo.com/-/user_settings/personal_access_tokens`).
2. **Generate token → Legacy token** (en la interfaz nueva). **Name:** `RewindDB (lectura)`.
3. **Expiration date:** elegí una fecha (por defecto 365 días; tu instancia puede limitar el máximo).
4. **Scopes:** `read_api` alcanza para listar MRs y leer sus archivos. Si tu instancia exige más para los archivos del repositorio, sumá `read_repository`.
5. **Generate token**, copiá el valor (`glpat-…`) de inmediato: no se vuelve a mostrar.
6. Pegalo en la tarjeta **GitLab** de la GUI (completá *Host* si no es gitlab.com) y pulsá **Probar conexión** (*Conectado como \<tu-usuario\>*), o exportá `REWINDDB_GITLAB_TOKEN` (y `REWINDDB_GITLAB_HOST` si aplica).

Detalle oficial: <https://docs.gitlab.com/ee/user/profile/personal_access_tokens.html>

#### Git local

No hay token: RewindDB lee los objetos del repositorio ya clonado en tu disco. La cuenta/credenciales del remoto no intervienen. Indicá la carpeta en el campo *Ruta* del panel (o `REWINDDB_GIT_PATH`) y pulsá **Probar conexión** en su tarjeta: debe responder *Repositorio válido: …\.git\*. La rama base es `main` salvo `REWINDDB_GIT_BASE` o el campo *Base*.

**Tests de integración (opcional):** `dotnet test --filter Category=Integration` corre Git local real contra un repo temporal y, sólo si están seteadas las variables de la tabla de §8, prueba GitHub/Azure/GitLab reales (si falta alguna, el test se omite con el motivo). La suite por defecto y CI nunca los ejecutan.

---

## 9. API HTTP

### 9.1 Endpoints

| Método | Ruta | Función |
| --- | --- | --- |
| GET | `/api/health` | Estado, cantidad de motores y orígenes |
| GET | `/api/engines` | Motores, capacidades, terminador y palabras clave |
| GET | `/api/sources` | Orígenes disponibles |
| POST | `/api/plans` | Plan ordenado (acepta `selectedPaths`) |
| POST | `/api/apply` | Aplica el plan (acepta `selectedPaths`) |
| POST | `/api/rollback` | Rollbacks en orden inverso |
| POST | `/api/preview` | Impacto sin escrituras (acepta `selectedPaths`) |
| POST | `/api/undo` | Deshace por clave de journal |
| POST | `/api/rollback-suggest` | Sugerencia IA |
| POST | `/api/object-definition` | Definición vigente del objeto del script en la BD + rollback autogenerado (sólo lectura) |
| POST | `/api/explain` | Plan de ejecución de un SELECT/WITH sin ejecutarlo (json/xml/text según motor) |
| POST | `/api/connections/test` | Prueba la conexión sin ejecutar SQL del usuario |
| POST | `/api/journal/list` | Entradas del journal del servidor para la conexión |
| GET | `/api/ai/status` | Estado de los proveedores IA sin ejecutar ninguna sugerencia |
| POST | `/api/trials` | Abre una prueba |
| POST | `/api/trials/{id}/execute` | Ejecuta SQL y devuelve filas **con columnas**, errores y tiempos |
| POST | `/api/trials/{id}/commit` | Confirma la prueba |
| POST | `/api/trials/{id}/rollback` | Descarta la prueba |
| POST | `/api/trials/{id}/heartbeat` | Renueva el TTL |
| GET | `/api/scripts/content?path=` | Lee un `.sql` permitido |
| PUT | `/api/scripts/content` | Guarda un `.sql` permitido |
| PUT | `/api/scripts/rollback` | Crea/actualiza el `_VOLVER.sql` |
| GET | `/api/scripts/list?folder=` | Lista `.sql` y rollbacks de una carpeta permitida |
| GET | `/api/scripts/browse?folder=` | Carpetas para el explorador de árbol (FolderTree) |
| GET | `/api/sources/connections` | Estado de las tarjetas de conexión de orígenes (sin tokens) |
| POST | `/api/sources/connections/{service}` | Prueba y deja activo un token en la memoria del servidor |
| POST | `/api/sources/changes` | Lista conjuntos de cambios de un origen |
| POST | `/api/sources/materialize` | Materializa cambios en carpeta permitida |
| DELETE | `/api/sources/connections/{service}` | Quita el token de la sesión del servidor |
| GET | `/api/profiles` | Perfiles guardados, sin contraseñas |
| POST | `/api/profiles` / DELETE `/api/profiles/{name}` | Guarda / elimina un perfil |
| GET | `/api/projects` | Proyectos guardados |
| POST | `/api/projects` / DELETE `/api/projects/{name}` | Guarda / elimina un proyecto |

### 9.2 Cultura y ejemplos

La API responde en la cultura de `?culture=es-AR|en` o `Accept-Language`. Es lo que usa la GUI para que mensajes del servidor y textos del navegador coincidan.

```bash
curl -X POST 'http://localhost:5036/api/preview?culture=en' \
  -H 'Content-Type: application/json' \
  -d '{"connection":{"providerId":"sqlite","server":"local","database":":memory:"},"scriptsFolder":"./scripts"}'

curl 'http://localhost:5036/api/scripts/list?folder=C%3A%5Cscripts'

curl -X PUT 'http://localhost:5036/api/scripts/content' \
  -H 'Content-Type: application/json' \
  -d '{"path":"C:\\scripts\\01_create.sql","content":"SELECT 1;"}'
```

---

## 10. Sugerencias con IA

Opcional; **nunca aplica nada por sí sola**.

### Ollama (local, privado)

```bash
ollama pull llama3.2
rewind rollback-suggest --script ./scripts/01_create_tabla.sql
export REWINDDB_OLLAMA_ENDPOINT=http://localhost:11434
export REWINDDB_OLLAMA_MODEL=llama3.2
```

El SQL no sale de la máquina.

### Gemini (opt-in)

```bash
export REWINDDB_AI_KEY=...
rewind rollback-suggest --script ./scripts/01_create_tabla.sql --ai-provider gemini
```

Antes de enviar se **sanitiza** el script: se quitan comentarios y se reemplazan literales por `'?'`. Si el modelo no puede revertirlo responde `CANNOT_REVERSE`. Toda sugerencia se marca como no verificada y requiere revisión humana; en la GUI se guarda como rollback sólo si pulsás *Guardar rollback*.

---

## 11. Seguridad por diseño

- **Rutas permitidas:** la API valida cada archivo contra `AllowedRoots`. Sin configuración explícita, las raíces por defecto son las **unidades locales de la máquina** donde corre la API (pensado para `localhost`): quien alcance la API puede explorar y leer/escribir `.sql` con los permisos del proceso. Antes de exponerla a una red, restringí `AllowedRoots` a tus carpetas de scripts; fuera de raíz responde `400`.
- **Sin secretos:** passwords y tokens se leen del entorno; `ConnectionDto` no tiene password.
- **Sin archivos arbitrarios:** el navegador nunca lee el disco; todo pasa por la API.
- **Confirmación explícita:** apply, rollback, undo y commit de trial requieren una segunda acción.
- **Journal e idempotencia:** `rewinddb_journal` evita reaplicar lo ya aplicado.
- **IA revisable:** jamás se ejecuta automáticamente.
- **Auditoría:** `scripts/audit-secrets.sh` falla en CI si detecta tokens o bases de datos trackeadas.
- **Trazabilidad:** cada script conserva su origen (`azure-shelveset:id`, `github-branch:…`, `git:…`).

---

## 12. Cómo volver atrás

| Situación | Acción |
| --- | --- |
| Probaste y no te gustó | *Descartar* en la consola, o `POST /api/trials/{id}/rollback`, o `rewind trial` sin `--commit` |
| Olvidaste una prueba abierta | El worker la expira tras `TrialIdleMinutes` y revierte; la GUI muestra el aviso |
| Querés deshacer un apply | `rewind undo ... --journal <clave>` o el botón *Deshacer…* de la GUI |
| Querés revertir todo un plan | `rewind rollback ...` o *Ejecutar rollback…* (ordén inverso) |
| Un script no tiene rollback | Generálo desde la definición vigente en la BD (*Plan* → **Generar**, borrador revisable en la vista *Rollback*) o con *Rollback con selección*; la IA es el fallback |
| Querés reaplicar | Primero `undo` para borrar la entrada del journal |
| Querés repetir una ejecución | *Repetir* en el historial de la GUI |

---

## 13. Idioma y accesibilidad

- CLI: `--culture en` o `REWINDDB_CULTURE=en`.
- API: `?culture=` / `Accept-Language`.
- GUI: selector es/en en caliente; 530 claves generadas desde los `.resx`. El manual integrado y los mensajes de la API comparten esa única fuente.
- Tema visual a elección (**Oscuro / Claro / Alto contraste**) persistido entre sesiones; el editor Monaco sigue al tema (`vs-dark` / `vs` / `hc-black`) y el árbol de pestañas se adapta solo vía variables de color.
- Navegación por teclado, foco visible, tooltips accesibles y `aria-*` en diálogos.

---

## 14. Recetas recomendadas

### A) Scripts locales → aplicar con control

1. GUI → *Archivos locales* → listar carpeta → marcar scripts → *Usar selección*.
2. En el panel *Trabajo*: *Cargar archivos* → revisar el orden y desmarcar lo que no quieras.
3. Si falta un rollback: *Generar* desde la BD (o *Generar faltantes* en lote), revisar el borrador en la vista *Rollback* y *Guardar generados*. En SPs, comparar con *Diff vs BD* antes de aplicar.
4. Seleccionar script → editar → `Ctrl+S`.
5. *Analizar impacto* → leer avisos.
6. *Aplicar plan…* → confirmar el resumen.
7. Si algo falla: *Deshacer…* o *Ejecutar rollback…*.

### B) Un PR → probar sin tocar producción

1. `rewind source github use <rama> --owner O --repo R --base main --out ./scripts`.
2. `rewind plan --scripts ./scripts` y `rewind preview ...`.
3. `rewind trial ... --script "<consulta>"` (sin `--commit`).
4. Si todo está bien, `rewind apply ...`.

### C) Revisar una sugerencia de IA

1. `rewind rollback-suggest --script ./scripts/01_x.sql`.
2. Leer `isVerified`, `cannotReverse` y `notes`.
3. Copiar/insertar en el editor, revisar, guardar como `_VOLVER.sql`.
4. Verificar con `undo` en un entorno de prueba.

---

## 15. Desarrollo y verificación

```bash
dotnet build RewindDB.slnx          # 0 errores / 0 advertencias
dotnet test RewindDB.slnx           # 92 tests (+3 de integración omitidos sin credenciales)
cd src/RewindDB.Web && npm test     # 150 tests de la SPA
npm run build
python .opencode/tools/check_resx_parity.py \
  src/RewindDB.Infrastructure/Localization/Messages.resx \
  src/RewindDB.Infrastructure/Localization/Messages.en.resx \
  --json-out src/RewindDB.Web/src/i18n
```

CI: auditoría de secretos, paquete y SPA (Node 24), build con `-warnaserror`, tests funcionales y presupuestos de rendimiento. Detalle en [`QUALITY_GATES.md`](QUALITY_GATES.md).

---

## 16. Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| `Falta REWINDDB_AZURE_PAT` | Env var ausente | Definir PAT con scope `vso.code` |
| `Motor no soportado` | ID incorrecto | Ver `rewind providers` |
| `DDL NO reversible` | MySQL/MariaDB/Oracle | Usar rollback explícito; no confiar en `--single-transaction` |
| `No hay un script aplicado con clave …` | Clave distinta de `RelativePath` | Copiar la ruta exacta de `rewind plan` |
| `Permiso denegado en rewinddb_journal` | Sin permisos de DDL | Precrear la tabla en la base destino |
| Un script se omite al aplicar | Ya está en el journal | `rewind undo` con su clave |
| `Ruta fuera de las raíces permitidas` | Archivo fuera de `AllowedRoots` | Configurar `RewindDB__AllowedRoots__0` |
| El tool no se encuentra | PATH sin actualizar | Reabrir terminal o `dotnet tool list --global` |
| IA no responde | Ollama apagado/modelo faltante | `ollama serve` y `ollama pull llama3.2` |
| Un panel «desapareció» | Está colapsado a tira, en otra zona o su pestaña se movió de grupo | Barra de tareas o menú **Ver** (los checks muestran la visibilidad real); en última instancia, *Restablecer layout* |
| El layout no persiste | `localStorage` bloqueado (modo privado) o layout guardado de otra versión | Revisar las claves `rewinddb.layout.v2` (árbol) y `rewinddb.theme` en las devtools del navegador; un JSON inválido vuelve a defaults sin romper |
| Error de compilación en la GUI | `node_modules` desactualizado | `npm ci` y `npm run build` |

---

## 17. Glosario y referencias

- [README](../README.md) — resumen del proyecto.
- [Manual de la GUI](GUI_MANUAL.md) — pantalla por pantalla.
- [Plan de layout de escritorio](PLAN_LAYOUT_ESCRITORIO.md) — zonas, docking, flotantes y estado de la cola; [gate UC-44a](use-cases/UC-44a-gate-nativo.md) — decisión de empaquetado nativo (Tauri 2 + PWA).
- [CHANGELOG](CHANGELOG.md) — historia completa por UC.
- [Arquitectura y mapeo](MAPEO.md) — de dónde viene cada pieza.
- [Matriz de paridad](PARIDAD_GUI.md) — GUI retirada vs SPA.
- [Revisión UI/UX](UX_REVIEW.md) — por qué la GUI es un IDE.
- [Plan de integraciones](PLAN_INTEGRACIONES.md) — historia de las integraciones.
- [Cola de ejecución](COLA_EJECUCION.md) — hitos y pendientes.
- [Puertas de calidad](QUALITY_GATES.md) — CI y rendimiento.
- [Licencias de terceros](THIRD_PARTY_LICENSES.md) — incluye el aviso sobre Oracle.
- [Issues](https://github.com/DamianGuidone/RewindDB/issues) — seguimiento público.
