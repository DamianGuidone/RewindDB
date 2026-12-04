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
| `ITextLocalizer` | `ResourceTextLocalizer` (`Messages.resx` / `Messages.en.resx`), `PassthroughTextLocalizer`, **`UiTextLocalizer` (wrapper de UI con `Switch(culture)`)** | Casi todos los casos de uso, CLI, API, GUI (claves `Ui*`, `Preview_*`, `Trial_*`, `WarningPrefix`) |
| `IProgressReporter` | `ConsoleReporter` (CLI), `ApiProgressReporter` (API), **`UiProgressReporter` (GUI, resumen localizado)** | `ExecutePlan`, `RollbackRunner`, `TrialService` |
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

## Impacto del Issue #7 (implementado en `feat/gui-real`)

**Archivos tocados:** `src/RewindDB.Ui/MainWindow.axaml`, `MainWindow.axaml.cs`, `App.axaml.cs`, `UiProgressReporter.cs`, `UiDependencies.cs` (nuevo), `UiTextLocalizer.cs` (nuevo), `RewindDB.Ui.csproj`, `Messages.resx`, `Messages.en.resx`, `.opencode/tools/check_resx_parity.py` (nuevo).

**Contratos introducidos:**

| Contrato | Definición | Consumidor |
| --- | --- | --- |
| `UiDependencies` | `ISourceProviderResolver`, `IDbProviderResolver`, `IRollbackGeneratorResolver`, `IScriptRepository`, `IClock`, `UiTextLocalizer` | `MainWindow` (inyectado por `App`) |
| `UiTextLocalizer : ITextLocalizer` | `Func<string, ITextLocalizer>` + `Switch(culture)` | `MainWindow`, `UiProgressReporter`, todos los casos de uso de la ventana |
| `UiProgressReporter : IProgressReporter` | `Action<string>` + localizador → `ResultBox.Text`, resumen vía clave `Summary` | `ExecutePlan`, `RollbackRunner`, `TrialService` |

**Claves i18n:** las 19 del WIP más `UiFolder`, `UiError`, `UiTrialNone`, `UiTrialOpen`; `UiTrialRun` pasa a "Probar (sin confirmar)" / "Run (uncommitted)". Paridad verificada: **72 claves** en ambos `.resx` con `.opencode/tools/check_resx_parity.py`.

**Componentes UI afectados:** `SourceCombo/SourceList`, `FolderBox`, `PlanList`, `EngineCombo`, `ServerBox/DatabaseBox/UserBox`, `ScriptEditor/RollbackEditor`, `HighlightBox`, `ResultBox`, `TrialScriptBox`, `Minimap`.

**Deuda resuelta:** `App.OnFrameworkInitializationCompleted` es el composition root; `MainWindow` ya no compone adaptadores de `Infrastructure`. `RewindDB.Ui.csproj` referencia `Application` explícitamente. `AVLN3001` se suprime con comentario: la ventana se crea por DI, no por URI XAML.

**Decisiones funcionales:** el plan de `ApplyPlan` se construye con `DryRun: false` y `CommitPerScript: true`; `PreviewImpact` sigue siendo sólo lectura. `Probar` deja el trial abierto y `Confirmar`/`Descartar` deciden; al cerrar la ventana se llama `RollbackAllAsync`. El resumen de ejecución lo escribe el reporter (sin duplicados).

**Estado:** build **0 errores / 0 advertencias**, **40/40 tests**. Ver `TASKS.md` → Completadas y `UC-01`.

## Convención de actualización

Al cerrar una unidad de trabajo, agregar aquí: contratos nuevos/cambiados, entidades, handlers/casos de uso, endpoints, claves de localización y componentes UI afectados. Mantener las tablas anteriores vigentes.
