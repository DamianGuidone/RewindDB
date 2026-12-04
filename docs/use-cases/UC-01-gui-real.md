# UC-01 — Conectar la GUI real: diff, editor y resultados

- **Issue:** [#7 — Conectar la GUI real: diff, editor y resultados](https://github.com/DamianGuidone/RewindDB/issues/7)
- **Rama:** `feat/gui-real`
- **Estado:** Especificado → en implementación
- **Módulo:** `RewindDB.Ui` (Avalonia 12.2.1) sobre `Application` + puertos de `Domain`

## Actores

| Actor | Descripción |
| --- | --- |
| Usuario de GUI | Opera la ventana principal sin salir de ella |
| Host de la aplicación (`App`) | Compone adaptadores de `Infrastructure` e inyecta dependencias en la ventana |
| Sistema de origen | shelveset/rama/PR/MR o git local vía `ISourceChangeProvider` |
| Motor de base de datos | Uno de los 9 `IDbProvider` |
| Generador de rollback | `IRollbackGenerator` (Ollama local por defecto) |

## Precondiciones

1. `RewindDB.slnx` compila y los 40 tests pasan en `main`.
2. Existen los casos de uso `LoadScripts`, `BuildExecutionPlan`, `ExecutePlan`, `PreviewImpact`, `SuggestRollback`, `ExecuteRollback`/`UndoApplied` y el servicio `TrialService`.
3. `Messages.resx` / `Messages.en.resx` contienen las claves `Ui*`, `Summary`, `Preview_Header`, `Suggest_*`, `Trial_*` y `WarningPrefix`.
4. La UI recibe del host resolutores de puertos (`ISourceProviderResolver`, `IDbProviderResolver`, `IRollbackGeneratorResolver`), `IScriptRepository`, `IClock` e `ITextLocalizer`. **No compone `Infrastructure` dentro de `MainWindow`.**

## Flujo principal

1. El host crea `UiDependencies` con `SourceProviderRegistry.CreateDefault()`, `DbProviderRegistry.CreateDefault()`, `RollbackGeneratorResolver.CreateDefault()`, `FileSystemScriptRepository`, `SystemClock` y `ResourceTextLocalizer`, y construye `MainWindow(deps)`.
2. La ventana lista motores y orígenes en los `ComboBox` y aplica idioma/tema a todas las etiquetas y botones.
3. El usuario elige un origen y pulsa **Listar**: se invoca `ISourceProviderResolver.Get(id).ListAsync(ct)`; los ids se muestran en `SourceList`.
4. El usuario hace doble clic en un change set: se obtiene con `GetAsync`, se materializa con `SourceChangeMaterializer` en una carpeta temporal y se carga con `IScriptRepository.LoadAsync`.
5. `BuildExecutionPlan` produce un **`ExecutionPlan` con `DryRun: false` y `CommitPerScript: true`** para aplicar, y su lista de scripts alimenta `PlanList` en orden.
6. Al seleccionar un script se muestran el script y su rollback en editores lado a lado, se resaltan palabras clave según `IDbProvider.Keywords` (`HighlightBox`) y se dibuja el minimapa de diferencias (`Canvas`).
7. **Preview** ejecuta `PreviewImpact` (sólo lectura/estimación) y muestra sentencias, categoría, filas estimadas, reversibilidad y avisos.
8. **Aplicar** ejecuta `ExecutePlan` con el plan real (`DryRun: false`), `RollbackRunner` para deshacer parciales y `UiProgressReporter` para volcar mensajes localizados en `ResultBox`.
9. **Probar** abre un trial con `TrialService.BeginAsync`, ejecuta las sentencias de `TrialScriptBox` con `ExecuteAsync`, muestra filas y avisos y **deja la transacción abierta**; el usuario elige **Descartar** (comportamiento por defecto) o **Confirmar** con `RollbackAsync` / `CommitAsync`.
10. **Sugerir rollback** usa `SuggestRollback` con el generador resuelto y muestra siempre la marca "NO verificada"; nunca ejecuta ni modifica el plan.
11. Al cerrar la ventana se revierten los trials abiertos con `RollbackAllAsync`.

## Flujos alternativos y excepciones

- **Sin selección** en plan u origen: se muestra `UiNoSelection` y no se llama a ningún caso de uso.
- **Fallo de proveedor / API / IA:** el manejador común `Safe` captura la excepción y escribe `ERROR: <mensaje>` en `ResultBox`; la ventana sigue usable.
- **DDL no transaccional:** `TrialService` agrega `Trial_DdlWarning`; `PreviewImpact` marca `reversible=false` y avisa con `Impact_DdlNotReversible`.
- **Sin rollbacks abiertos al confirmar/descartar:** se muestra `UiTrialNone` y no se muta ninguna transacción.
- **Cancelación:** todas las operaciones reciben `CancellationToken`; las excepciones de cancelación se tratan como error visible.
- **Cierre con trial abierto:** se fuerza `RollbackAllAsync` antes de cerrar; nunca queda una transacción confirmada por accidente.

## Postcondiciones

- El plan y sus estados quedan visibles en `PlanList`; el journal de la base refleja sólo los scripts aplicados con éxito.
- Todo mensaje del caso de uso aparece en `ResultBox` en el idioma activo, sin duplicados del reporter y del propio handler.
- Ningún trial queda abierto al cerrar la ventana; no se guardan credenciales en la UI (se resuelven por entorno).
- La UI depende únicamente de `Application` y puertos de `Domain`; `Infrastructure` se referencia sólo desde el host (`App.axaml.cs`).

## Reglas de negocio

1. `Apply` **nunca** usa un plan con `DryRun: true`; el preview no aplica escrituras.
2. `TrialService` descarta por defecto; confirmar requiere acción explícita del usuario.
3. Las sugerencias de IA son no verificadas y requieren revisión humana.
4. Idempotencia: el journal evita reaplicar scripts ya aplicados.
5. Localización es-AR por defecto e inglesa con `REWINDDB_CULTURE`; sin literales de UI en `Application`.
6. Resaltado y minimapa son presentación pura: no alteran el contenido de los scripts.

## Diagrama de secuencia

```mermaid
sequenceDiagram
    actor U as Usuario
    participant H as App (host)
    participant W as MainWindow
    participant S as ISourceProviderResolver
    participant R as IScriptRepository
    participant P as BuildExecutionPlan
    participant V as PreviewImpact
    participant E as ExecutePlan
    participant T as TrialService
    participant D as IDbProvider

    H->>H: compone adaptadores Infrastructure
    H->>W: new MainWindow(UiDependencies)
    U->>W: elegir origen y Listar
    W->>S: Get(id).ListAsync(ct)
    S-->>W: SourceChangeSet[]
    U->>W: doble clic en change set
    W->>S: GetAsync(id)
    S-->>W: SourceChangeSet
    W->>R: LoadAsync(carpeta materializada)
    R-->>W: ScriptGroup
    W->>P: Execute(root, DryRun:false)
    P-->>W: ExecutionPlan (orden)
    U->>W: seleccionar script
    W->>R: ReadAsync(script / rollback)
    W->>W: resaltar Keywords + minimapa
    U->>W: Preview
    W->>V: ExecuteAsync(profile, db, plan)
    V->>D: COUNT(*) derivado (sólo lectura)
    V-->>W: ImpactReport
    U->>W: Aplicar
    W->>E: ExecuteAsync(profile, db, plan real)
    E->>D: sentencias + journal + commit por script
    E-->>W: ExecutionReport
    U->>W: Probar / Descartar
    W->>T: BeginAsync + ExecuteAsync
    T->>D: transacción (sin commit)
    T-->>W: filas y avisos
    W->>T: RollbackAsync o CommitAsync
    U->>W: Cerrar ventana
    W->>T: RollbackAllAsync
```
