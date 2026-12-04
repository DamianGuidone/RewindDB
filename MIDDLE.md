# MIDDLE.md — Mapa de influencias cruzadas

Última actualización: 2026-12-04

Documento vivo de impacto: qué contrato toca qué adaptador y qué se ve afectado al cambiarlo. Equivale al mapa de DTOs / commands / events / endpoints / hooks y componentes de UI en un proyecto React.

## Contratos del dominio (puertos)

| Puerto | Implementaciones | Consumidores |
| --- | --- | --- |
| `IDbProvider` | 9 proveedores en `Infrastructure/Providers` (`DbProviderRegistry`) | `ExecutePlan`, `ExecuteRollback`, `PreviewImpact`, `TrialService`, `RollbackRunner`, API, CLI, GUI (resaltado por `Keywords`) |
| `IScriptRepository` | `FileSystemScriptRepository` | `LoadScripts`, `BuildExecutionPlan`(vía `ScriptGroup`), `ExecutePlan`, `PreviewImpact`, `SuggestRollback`, GUI |
| `IProjectRepository` | `JsonProjectRepository` | CLI `profiles`, GUI futura |
| `ISourceChangeProvider` | 6 orígenes (`SourceProviderRegistry`) | `LoadScripts` + `SourceChangeMaterializer`, CLI `source …`, GUI WIP |
| `IRollbackGenerator` | `OllamaRollbackGenerator`, `GeminiRollbackGenerator` (`RollbackGeneratorResolver`) | `SuggestRollback`, CLI `rollback-suggest`, endpoint `/api/rollback-suggest`, GUI WIP |
| `ITextLocalizer` | `ResourceTextLocalizer` (`Messages.resx` / `Messages.en.resx`), `PassthroughTextLocalizer` | Casi todos los casos de uso, CLI, API, GUI (claves `Ui*`, `Preview_*`, `Trial_*`, `WarningPrefix`) |
| `IProgressReporter` | `ConsoleReporter` (CLI), `ApiProgressReporter` (API), **`UiProgressReporter` (GUI, nuevo en WIP)** | `ExecutePlan`, `RollbackRunner`, `TrialService` |
| `IClock` | `SystemClock` | `ExecutePlan`, `TrialService`, `RollbackRunner`, tests deterministas |

## Entidades que viajan entre capas

`ScriptFile`, `ScriptGroup`, `ExecutionPlan`, `ExecutionOptions`, `ExecutionReport`, `ImpactReport`, `RollbackSuggestion`, `Trial`, `ConnectionProfile`, `ProviderCapabilities`, `SourceChange`.

**Regla:** las entidades de dominio crosses capas; los DTOs de `RewindDB.Api/Dtos.cs` son el contrato HTTP y no se usan en `Domain`.

## Casos de uso → superficies

| Caso de uso (`Application/UseCases`) | CLI | API | GUI WIP |
| --- | --- | --- | --- |
| `LoadScripts` / `BuildExecutionPlan` | `plan` | `/api/plan` | `LoadFolder`, `LoadSource`, `PlanList` |
| `ExecutePlan` | `apply` | `/api/apply` | `ApplyPlan` |
| `ExecuteRollback` / `UndoApplied` | `rollback`, `undo` | `/api/rollback`, `/api/undo` | (no conectado aún) |
| `TrialService` (Application/Services) | `trial` | `/api/trial*` | `RunTrialAndDiscard`, `CommitButton`, `DiscardButton` |
| `PreviewImpact` | `preview` | `/api/preview` | `ShowPreview` |
| `SuggestRollback` | `rollback-suggest` | `/api/rollback-suggest` | `Suggest` |

## Impacto del WIP del Issue #7 (sin commitear)

**Archivos tocados:** `src/RewindDB.Ui/MainWindow.axaml`, `MainWindow.axaml.cs`, `Messages.resx`, `Messages.en.resx`, `UiProgressReporter.cs` (nuevo).

**Contratos introducidos:** `UiProgressReporter : IProgressReporter` → `Action<string>` → `ResultBox.Text`.

**Claves i18n nuevas:** `UiSource`, `UiPlan`, `UiConnection`, `UiEditor`, `UiTrial`, `UiResult`, `UiList`, `UiLoadFolder`, `UiPreview`, `UiApply`, `UiSuggest`, `UiTrialRun`, `UiCommit`, `UiDiscard`, `UiServer`, `UiDatabase`, `UiUser`, `UiDone`, `UiNoSelection` (ambos `.resx`).

**Componentes UI afectados:** `SourceCombo/SourceList`, `FolderBox`, `PlanList`, `EngineCombo`, `ServerBox/DatabaseBox/UserBox`, `ScriptEditor/RollbackEditor`, `HighlightBox`, `ResultBox`, `TrialScriptBox`, `Minimap`.

**Deuda arquitectónica detectada:** `RewindDB.Ui.csproj` referencia `Domain` + `Infrastructure` pero **no `Application`** (lo obtiene de forma transitiva vía `Infrastructure`). `MainWindow` compone registries, repositorios y reloj directamente; el criterio de aceptación del issue pide composición en el host. Si se continúa el issue, corregir en el mismo cambio.

**Estado:** no compila (5 errores, 3 warnings). Ver `TASKS.md` → En Progreso.

## Convención de actualización

Al cerrar una unidad de trabajo, agregar aquí: contratos nuevos/cambiados, entidades, handlers/casos de uso, endpoints, claves de localización y componentes UI afectados. Mantener las tablas anteriores vigentes.
