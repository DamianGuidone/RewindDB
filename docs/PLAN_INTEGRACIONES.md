# Plan de integraciones — RewindDB v1

Plan en **interacciones numeradas**. Cada interacción se ejecuta sola, deja un artefacto verificable y no depende de la siguiente. Se puede reordenar salvo donde se indica dependencia explícita.

Estado inicial: dominio, aplicación, 9 motores, repositorios, CLI y 18 tests (14 funcionales + 4 de rendimiento) funcionando. Objetivos de rendimiento confirmados y medidos.

---

## Interacción 1 — Generador de rollback con IA gratuita (extra, no nuclear)

**Objetivo**: sugerir el script inverso de un apply, sin aplicarlo nunca automáticamente.

**Investigación previa** (opciones gratuitas vigentes, verificar límites al implementar):
- **Ollama local**: `http://localhost:11434`, sin clave, sin costo y **sin enviar código a ningún servidor**. Es la opción recomendada por la restricción de privacidad.
- **Gemini free tier** (Google AI Studio): clave gratuita sin tarjeta; cuota diaria.
- **Groq / OpenRouter / Cloudflare** free tiers: alternativas con límites y condiciones que cambian seguido.

**Tareas**:
1. Nuevo puerto `IRollbackGenerator` en `Domain/Ports`: `Task<RollbackSuggestion> SuggestAsync(ScriptFile script, CancellationToken ct)`.
2. Adaptador `OllamaRollbackGenerator` (default) y `GeminiRollbackGenerator` (opt-in explícito).
3. Claves **sólo** por variable de entorno (`REWINDDB_AI_KEY`), nunca en archivos ni en el repo.
4. Sanitización previa: quitar literales y valores sensibles antes de enviar a un proveedor remoto.
5. Prompt versionado en `docs/prompts/` y tests con respuestas *fixture*: la CI **nunca** llama a un modelo real.
6. Resultado siempre marcado como **sugerencia**: requiere revisión humana y se muestra en el diff lado a lado del monolito recuperado.

**Criterio de aceptación**: `rewind rollback-suggest --script <archivo>` imprime una sugerencia, la marca como no verificada y no ejecuta nada. **Implementado** con Ollama por defecto y Gemini opt-in, sanitización y prompt `rollback-v1.md`, 4 tests con HTTP/modelos falsos. Si el proveedor remoto falla, devuelve error sin tocar la base. Falta probarlo contra Ollama real.

**Artefacto**: `IRollbackGenerator`, dos adaptadores, tests con fixture.

---

## Interacción 2 — Internacionalización (i18n)

**Objetivo**: que la herramienta no tenga strings hardcodeados.

**Tareas**:
1. Archivos `.resx` por cultura: `es-AR` (default) e `en`; after, `pt-BR` si se suma Firebird en LATAM.
2. `IStringLocalizer` o `ResourceManager` centralizado; en CLI, mensajes de `Program.cs` y `ConsoleReporter.cs` pasan por él.
3. Cultura configurable por `--culture` y variable `REWINDDB_CULTURE`; por defecto, la del sistema.
4. Mensajes con parámetros (`{0}`, `{1}`) en vez de concatenación, para que se puedan reordenar por idioma.
5. Test que cambia la cultura y verifica un mensaje traducido.

**Criterio de aceptación**: `rewind providers` imprime igual en `es-AR` y `en`, y el test de cultura pasa en CI. **Implementado**: `ITextLocalizer`, `Messages.resx` (es-AR) y `Messages.en.resx`, `ResourceTextLocalizer`, 4 tests y comando `help --culture en`. Los mensajes de `Program.cs`, `ConsoleReporter` y `TrialService` pasan por el localizador. Deuda menor: los mensajes internos de `ExecutePlan` y `RollbackRunner` siguen en español y se localizarán al conectar la GUI real.

---

## Interacción 3 — Tema claro y tema oscuro

**Objetivo**: preparar la capa visual sin decidir aún entre CLI y GUI.

**Decisión recomendada**: **Avalonia 11** con `FluentTheme`, multiplataforma y con `ThemeVariant.Light/Dark/HighContrast` nativo (ver documentación de Avalonia: *Setting theme variants* y *How to switch between light and dark themes*). `ResourceDictionary.ThemeDictionaries` con claves `Light` y `Dark` permite concentrar los colores propios. MAUI es alternativa, pero su theming es más propenso a aplicar parcialmente los recursos.

**Tareas**:
1. Proyecto `RewindDB.Ui` (Avalonia) que consuma **sólo casos de uso**, nunca Infrastructure directo.
2. `ThemeService` con preferencia persistida y detección del tema del sistema; alto contraste como tercer modo.
3. Diff lado a lado, minimapa y resaltado por proveedor (los `Keywords` ya están en `IDbProvider`).
4. CLI: respetar `NO_COLOR` y usar salida con colores opcional; no es "tema" pero evita sorpresas.

**Criterio de aceptación**: cambiar de tema en caliente sin reiniciar y sin perder la sesión de prueba activa. **Implementado**: proyecto `RewindDB.Ui` con Avalonia 12.2.1, `FluentTheme`, `ThemeService` puro y testeable, `ThemeVariant` Light/Dark y variante `HighContrast` derivada de Dark. Botones de tema e idioma en `MainWindow`. Falta conectar la ventana al diff y al editor reales (trabajo de UI, no de arquitectura).

**Dependencia**: Interacción 2 (i18n), ya resuelta.

---

## Interacción 4 — Integración con Azure DevOps (shelvesets TFVC)

**Objetivo**: seleccionar un **shelveset** del repo y convertir sus `.sql` en scripts del plan.

**Investigación** (no reinventar):
- NuGet **`Microsoft.TeamFoundationServer.Client`** (versión actual ~20.256.2) — cliente oficial de Azure DevOps para .NET.
- REST API TFVC 7.1:
  - `GET https://dev.azure.com/{org}/_apis/tfvc/shelvesets?api-version=7.1` — listar.
  - `GET https://dev.azure.com/{org}/_apis/tfvc/shelvesets/get?shelvesetId={id}&api-version=7.1` — detalle.
  - `GET https://dev.azure.com/{org}/_apis/tfvc/shelvesets/changes?shelvesetId={id}&api-version=7.1` — archivos cambiados.
  - `GET https://dev.azure.com/{org}/_apis/tfvc/shelvesets/getworkitems?shelvesetId={id}&api-version=7.1` — work items asociados.
- Scope necesario: `vso.code` (lectura de código, changesets y branches).

**Tareas**:
1. Nuevo puerto `ISourceChangeProvider`: `Task<IReadOnlyList<SourceChange>> ListAsync(...)`, `Task<SourceChangeSet> GetAsync(string id, ...)`.
2. `AzureShelvesetProvider`: lista shelvesets, trae cambios, filtra `*.sql`, descarga contenido.
3. Autenticación con PAT **só** por variable de entorno (`REWINDDB_AZURE_PAT`); organización y proyecto por `--org`/`--project`; nada de URLs ni nombres de servidores en el repo.
4. Mapear `SourceChange` → `ScriptFile`, con el id del shelveset como etiqueta del plan.
5. Paginación y manejo de permisos: un shelveset de otro usuario puede no ser legible.
6. Comando: `rewind source azure list` / `rewind source azure use <id>`.

**Criterio de aceptación**: con un PAT de prueba, `rewind source azure list` muestra shelvesets y `source azure use <id> --out <carpeta>` materializa los `.sql` para que `plan` arme el orden. **Implementado con tests con `HttpMessageHandler` falso**; queda pendiente la prueba contra un tenant real.

**Decisión tomada**: se descartó `Microsoft.TeamFoundationServer.Client`. Aunque es el cliente oficial, arrastra `System.Security.Cryptography.Xml` con vulnerabilidades de gravedad alta que no se resuelven con las versiones disponibles, y `System.Drawing.Common` con una crítica. Para una herramienta pública no es aceptable: se usa la REST API 7.1 documentada con `HttpClient`. No es reinventar: son endpoints oficiales.

**Limitación a documentar**: esto aplica a **TFVC**, no a repositorios Git de Azure DevOps (ésos van por la Interacción 5).

---

## Interacción 5 — Cambios desde una rama de GitHub

**Objetivo**: el mismo flujo, pero tomando la diferencia entre dos ramas en lugar de un shelveset.

**Investigación**: **Octokit.NET** (cliente oficial .NET de GitHub, .NET Standard 2.0+). El método `client.Repository.Commit.Compare(owner, repo, base, head)` devuelve `Comparison.Files`, donde cada `GitHubCommitFile.Path`, `.Status` y `.Patch` describen el cambio.

**Tareas**:
1. `GitHubBranchProvider : ISourceChangeProvider`: elegir repo, base y head, listar archivos modificados, descargar el contenido del head por `Repository.Content.GetAllContentsByRef`.
2. Token por `REWINDDB_GITHUB_TOKEN`; respetar rate limits y paginación.
3. Filtrar `.sql`, respetar `Added`/`Modified` y marcar `Removed` para no aplicar.
4. Comando: `rewind source github --owner <o> --repo <r> --base <b> --head <h>`.

**Criterio de aceptación**: el plan resultante tiene los mismos campos que el de Azure, y un test con respuestas fixture no necesita red. **Implementado** con `IGitHubGateway` fachada, `OctokitGitHubGateway` y tests con gateway falso. CLI: `source github list|use`. Queda pendiente la prueba contra un repo real; Octokit 14.0.0 no introdujo avisos de vulnerabilidad.

---

## Interacción 6 — Más proveedores de origen (todos detrás del mismo puerto)

**Objetivo**: que la herramienta se complemente con lo que ya usa el equipo, sin acoplarse a uno.

**Proveedores sugeridos** (en orden de costo/beneficio):
1. **Git local (LibGit2Sharp)**: `git diff base..head` sin red, funciona offline y sirve para probar antes de subir. El más barato.
2. **GitHub Pull Request**: reutiliza Octokit con `PullRequest.Files`.
3. **Azure Git PR**: `GitHttpClient` de `Microsoft.TeamFoundationServer.Client`, iterations + changes.
4. **GitLab MR changes API** y **Bitbucket PR diff**: mismo patrón con `HttpClient`.
5. **ZIP / carpeta local**: ya implementado por `FileSystemScriptRepository`; se registra como proveedor más.

**Tareas**:
1. `SourceProviderRegistry` análogo a `DbProviderRegistry`.
2. `SourceChange` con `Path`, `Content`, `Kind` (Added/Modified/Removed), `Origin` (shelveset/branch/commit/PR/ZIP).
3. Trazabilidad: cada `ScriptFile` recuerda su origen y se imprime en el reporte.

**Criterio de aceptación**: alternar entre origen local, GitHub y Azure sin cambiar los casos de uso de `apply`/`trial`. **Implementado**: los seis orígenes están en `SourceProviderRegistry` (`source providers` los lista). Git local usa un repo temporal real en tests; los demás usan handlers falsos. Deuda menor: la autenticación Basic de Azure está duplicada entre shelvesets y Git PR; se extraerá a un cliente compartido.

---

## Interacción 7 — La funcionalidad nueva: *Impact Preview + Undo*

**Objetivo**: no competir con Flyway, DbUp ni Liquibase (ellos hacen migraciones versionadas). Diferenciarse donde no hay herramienta cómoda: **probar una change de código directamente contra la base y poder tirarla atrás con un comando**.

**Tareas**:
1. `ImpactPreview` antes de aplicar:
   - conteo estimado de filas (`COUNT(*)` sobre el `WHERE` cuando se puede derivar),
   - detección de DDL no reversible según `ProviderCapabilities`,
   - aviso de `DELETE`/`UPDATE` sin `WHERE`,
   - duración estimada de bloqueo en base a ejecuciones anteriores del journal.
2. `Undo` de un solo comando: `rewind undo --journal <clave>` busca la entrada, ejecuta el rollback emparejado o la sugerencia de IA revisada, y verifica que la tabla quedó como estaba.
3. Trazabilidad completa en el reporte: **origen (shelveset/rama/commit) → script → ejecución → rollback → journal**.
4. `TrialService` ya cubre el "probar"; esta interacción lo conecta con el origen del cambio.

**Criterio de aceptación**: un flujo demo: seleccionar un shelveset → ver impacto → aplicar en trial → descartar → el reporte muestra de dónde vino el script y qué se deshizo. **Implementado** con `PreviewImpact`, `UndoApplied`, `CountRewrite`, CLI `preview`/`undo` y endpoints `/api/preview` y `/api/undo`. Falta el demo end-to-end contra un origen real.

**Por qué es nuevo**: las herramientas de migración piensan en *versiones*; las de BD piensan en *consultas*. Acá la unidad es el **cambio de código**, con preview, prueba y deshacer, y con IA sólo como sugerencia revisable.

---

## Interacción 8 — Seguridad, licencias y publicación

**Objetivo**: que sea publicable sin filtrar nada.

**Tareas**:
1. Auditoría de secretos en CI (patrones de PAT/token, `.env`, `.db`).
2. README público con quickstart,Capturas con **datos sintéticos** y GIF del flujo trial.
3. `dotnet pack` del tool, firma si aplica, primer release `v0.1.0`.
4. Licencia MIT ya presente; verificar que las dependencias (Npgsql, MySqlConnector, Oracle, Firebird, DuckDB, Octokit, TFS client) sean compatibles con MIT.

**Criterio de aceptación**: `dotnet tool install -g DamianGuidone.RewindDB` y `rewind providers` desde una máquina limpia.

---

## Interacción 9 — Puertas de calidad

**Tareas**:
1. CI con: build, 14 tests funcionales, 4 de rendimiento (con `Trait Category=Performance`) y auditoría de secretos.
2. Tests de integración **opcionales** (`Trait Category=Integration`), habilitados sólo con variables de entorno: nunca contra servidores reales por defecto.
3. Presupuesto: 2 s / 500 ms / 60 s / 100 ms ya medidos; fallar el build si se rompen.

**Criterio de aceptación**: `dotnet test` verde en local y en GitHub Actions, sin credenciales.

---

## Interacción 10 — Orden de ejecución recomendado

1. **Interacción 2** (i18n) y **3** (temas) — bases de la UI, baratas y sin dependencias externas.
2. **Interacción 4** (Azure shelvesets) — la que más valor aporta al flujo de trabajo actual.
3. **Interacción 5** (GitHub) y **6** (más orígenes) — reutilizan el mismo puerto.
4. **Interacción 1** (IA gratis) — extra, después de que el flujo base esté firme.
5. **Interacción 7** (Impact Preview + Undo) — el diferencial, se apoya en 1, 4 y 6.
6. **Interacción 8** (publicación) y **9** (calidad) — cierre.

---

## Fuentes consultadas

- Azure DevOps REST API — Shelvesets: `https://learn.microsoft.com/en-us/rest/api/azure/devops/tfvc/shelvesets`
- Azure DevOps REST samples y paquetes cliente: `https://learn.microsoft.com/en-us/azure/devops/integrate/get-started/rest/samples`
- `Microsoft.TeamFoundationServer.Client` en NuGet
- Octokit.NET: `https://github.com/octokit/octokit.net`
- Avalonia — theme variants y localización: `https://docs.avaloniaui.net/docs/styling/theme-variants` y `.../app-development/localizing`
- Ollama (local, sin clave): `https://ollama.com`
- Gemini API free tier (Google AI Studio): `https://aistudio.google.com`
