# Matriz de paridad GUI — RewindDB v1 (UC-03 Fase 6)

Estado: **en progreso** · Issue [#21](https://github.com/DamianGuidone/RewindDB/issues/21) · Rama `feat/gui-react-spa` · Especificación: `docs/use-cases/UC-03-gui-react-spa.md` § *Fase 6*.

Comparación entre el adaptador de entrega de escritorio (`src/RewindDB.Ui`, Avalonia 12.2.1) y la SPA (`src/RewindDB.Web`, React 19 servida por la API). La matriz es documental: **no se retira ningún proyecto sin decisión explícita del usuario**.

## Matriz funcional

| Funcionalidad | Avalonia (`RewindDB.Ui`) | SPA (`RewindDB.Web`) | Estado | Evidencia | Nota / brecha |
| --- | --- | --- | --- | --- | --- |
| Orígenes (listar/use) | `SourceCombo`, `SourceIdBox`, `ListButton`, `SourceList`; `ISourceChangeProvider.ListAsync/GetAsync` + `SourceChangeMaterializer` a carpeta temporal | `SourcePanel`: `/api/sources`, `/api/sources/changes` y `/materialize` con `AllowedPathPolicy` | **Par** | `UC-01`; `npm test` flujo origen→plan; smoke `/api/sources/changes` 200 | SPA valida la carpeta de salida en el servidor; Avalonia materializa en temporal sin política |
| Carga de carpeta y plan | `LoadFolderButton` → `FileSystemScriptRepository.LoadAsync` + `BuildExecutionPlan`; `PlanList` ordenado | `PlanPanel` → `POST /api/plans`; tabla con `order`, `selected`, rollback y origen | **Par** | `PlanPanel` en `App.test.tsx`; 61/61 tests Fase 3 | SPA permite elegir cualquier script desde la tabla |
| Conexión | `EngineCombo`, `ServerBox`, `DatabaseBox`, `UserBox`; sin password | `ConnectionFields` + paquete `db-connection-panel`; perfiles y proyectos desde `/api/profiles` y `/api/projects` | **SPA superior** | 8 tests del paquete; smoke perfiles/proyectos 200 | SPA carga catálogo guardado; ambos omiten password (secretos por entorno) |
| Editor y resaltado | Dos `TextBox` lado a lado, `RenderHighlight` con `IDbProvider.Keywords`, minimapa `Canvas` propio | Monaco local: diff contra rollback, minimapa y Monarch SQL con `EngineDto.keywords` | **SPA superior** | `monacoSetup.ts`, `SqlEditor.tsx`; build con chunk diferido; smoke `EngineKeywords: 16` | El minimapa de Avalonia es una aproximación por líneas; Monaco ofrece diff real |
| Preview de impacto | `PreviewButton` → `PreviewImpact`, mensajes en `ResultBox` | `PreviewPanel` → `/api/preview` con tabla de sentencias y avisos | **Par** | `PreviewPanel`; smoke con aviso localizado en es/en | SPA muestra categoría, reversibilidad y filas estimadas en tabla |
| Apply | `ApplyButton`, plan `DryRun: false`, `CommitPerScript: true` | `ExecutionPanel` → `/api/apply`, confirmación en dos pasos y opciones `ExecutionOptionsDto` | **Par** | `App.test.tsx` aplica con confirmación; smoke apply dry-run 200 | SPA exige confirmación explícita en la propia pantalla |
| Rollback | No conectado en la ventana (`ExecuteRollback` sólo CLI/API) | `ExecutionPanel` → `/api/rollback` con confirmación | **SPA superior** | `ExecutionPanel.tsx`; tests del cliente | Brecha cerrada en la SPA; Avalonia no la cubre |
| Undo por journal | No conectado en la ventana | `ExecutionPanel` → `/api/undo` con clave de journal | **SPA superior** | `UndoApplied` 61/61 tests; `ExecutionPanel.tsx` | — |
| Sugerencia IA | `SuggestButton` → `SuggestRollback`, resultado en `ResultBox`, nunca aplica | `AiPanel` → `/api/rollback-suggest`, textarea de sólo lectura y botón "Insertar en el editor" | **Par** | Test * IA sin llamar a `/api/apply`*; UC-02/03 | SPA añade inserción revisable; ninguna ejecución automática |
| Modo prueba | `TrialButton` abre, `CommitButton`/`DiscardButton` cierran; cierre de ventana revierte | `TrialPanel`: begin/execute/commit/discard + heartbeat 60 s y expiración TTL | **SPA superior** | Tests heartbeat visible/oculto y 404 por expiración; smoke TTL Fase 3 | Avalonia no tiene TTL ni heartbeat; depende del cierre de la ventana |
| Resultados y reporter | `ResultBox` con mensajes del `UiProgressReporter`, resumen localizado | `ResultsPanel` con mensajes del `ApiProgressReporter` y estado de ejecución | **Par** | Tests de localización (64/64); smoke `/api/preview` en es/en | Limitación conocida: `ApiProgressReporter` es singleton (uso local monousuario) |
| Idioma | `LanguageButton` cambia `UiTextLocalizer.Switch` en caliente (es-AR/en) | Selector es/en con `I18nProvider`, persistencia y `document.lang` | **Par** | `I18nProvider.test.tsx`; `AmbientCultureTextLocalizer` 3 tests | SPA envía además `?culture=` a la API; mensajes de servidor y cliente coherentes |
| Temas | Claro / oscuro / alto contraste (`App.Themes.Set`) | Tema oscuro + alto contraste persistente con variables CSS y Monaco `hc-black`; **sin tema claro** | **Parcial** | `styles.css` `[data-contrast='high']`; test de contraste | Brecha aceptable a documentar: falta tema claro en SPA; Issue #6 ajusta alto contraste de Avalonia |
| Accesibilidad | Controles Avalonia con etiquetas localizadas; foco nativo | Enlace de salto, `:focus-visible`, `aria-live`, `lang`, `fieldset/legend`, `th scope`, `prefers-reduced-motion` | **SPA superior** | `App.test.tsx` (roles/nombres accesibles); `I18nProvider.test.tsx` | Sin auditoría con lector de pantalla todavía |
| Arranque y despliegue | Ejecutable de escritorio, composition root en `App.OnFrameworkInitializationCompleted` | SPA servida por la API (`wwwroot`) con proxy Vite en desarrollo | **Distinto** | `CopyWebDistToWwwroot`; smoke `/` 200, 404 API, fallback 200 | No es una brecha funcional: cambia el medio, no el comportamiento |
| Backend y seguridad | Casos de uso de `Application` sobre `IDbProvider` + journal | Mismos casos de uso vía API; sin password en el navegador; IA nunca automática | **Par** | `dotnet build` 0/0, `dotnet test` 64/64; smoke sin credenciales | Clean + Hexagonal intacto en ambos adaptadores |

## Estado de verificación

- Automatizado: `dotnet build RewindDB.slnx` **0 errores / 0 advertencias**; `dotnet test` **64/64**; `npm test` **12/12**; `npm run build` OK; `npm audit` limpio.
- Smoke HTTP: SPA servida con el bundle actual, `/api/health` ok (9 motores), `/api/no-existe` 404, fallback 200, cultura por `?culture=` y `Accept-Language`.
- Scripts centrales: paridad de 187 claves `.resx` y generación de JSON verificada en CI.
- **Pendiente (bloqueante para retiro):** verificación manual de la GUI en escritorio y de la SPA en el navegador. Este entorno no tiene pantalla, así que no se ha realizado; debe hacerla el usuario antes de decidir retirar Avalonia.

## Decisión pendiente

No se ha tomado. Opciones, con criterio técnico:

1. **Conservar `RewindDB.Ui` en paralelo (recomendado ahora):** mantiene una GUI de escritorio verificada y evita retirar código sin prueba manual. Coste: dos adaptadores que comparten dominio/casos de uso.
2. **Retirar `RewindDB.Ui`:** requiere confirmación explícita; se ejecutaría en commit separado (quitar el proyecto de `RewindDB.slnx`, referencias en tests/CI y documentación), con build 0/0 y tests en verde.
3. **Fusionar `feat/gui-react-spa` en `main` conservando ambas GUI:** habilita la SPA en producción sin perder Avalonia; la decisión de retiro queda diferida.

Registro de la decisión: se completará aquí y en `AGENT.md`/`CHANGELOG.md` cuando el usuario la comunique.
