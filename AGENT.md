# AGENT.md — Estado global del proyecto RewindDB v1

Última actualización: 2026-12-04

- **Repositorio:** https://github.com/DamianGuidone/RewindDB
- **Ruta local:** `E:\Damian\Proyectos\ApplyDB\ApplyDBv1.0.0_Nuevo\v1`
- **Rama:** `main`, integrada y pusheada; `feat/gui-real` y `fix/i18n-mensajes-internos` se eliminaron tras sendos merges fast-forward (Issues #7 y #3).
- **Stack:** .NET 10 (`RewindDB.slnx`, 7 proyectos), Avalonia 12.2.1, Python 3.14 (scripts), GitHub CLI 2.106.0 autenticado.

## Arquitectura vigente

**Clean Architecture + Ports & Adapters (Hexagonal), casos de uso estilo CQRS ligero.** No se propone cambio estructural: para una herramienta multi-motor que corre en CLI, API y GUI sobre un journal local, microservicios/serverless serían sobre-ingeniería y un CQRS con buses no aporta hoy.

```
Domain      Entidades + puertos (IDbProvider, IScriptRepository, IClock, ITextLocalizer, …)
Application UseCases (ExecutePlan, TrialService, PreviewImpact, UndoApplied, SuggestRollback, …)
Infrastructure 9 motores, 6 orígenes, IA (Ollama/Gemini), i18n, persistencia
Cli / Api / Ui  Adaptadores de entrega (dotnet tool / Minimal APIs+OpenAPI / Avalonia)
```

**Nota (2026-12-04):** el protocolo general habla de React y ahora este proyecto **si tendrá frontend web** (UC-03). La UI migra a Vite + React + TypeScript servida por la API; Avalonia se mantiene en paralelo hasta paridad funcional. `MIDDLE.md` es el mapa de influencias equivalente a hooks/servicios/componentes.

## Decisiones de diseño (no reabrir salvo pedido explícito)

| Decisión | Motivo |
| --- | --- |
| Reescritura limpia en `v1/`, monolito Python original intacto | El archivo es referencia de comportamiento, no código a copiar |
| Cero datos/nombres de cliente; secretos sólo por entorno | Restricción explícita |
| `IDbProvider` + journal `rewinddb_journal` | Multi-motor e idempotencia |
| REST 7.1 con `HttpClient` para Azure | NuGet oficial arrastraba avisos altos/críticos |
| Octokit.NET + LibGit2Sharp | Clientes oficiales sin vulnerabilidades |
| `TrialService` descarta por defecto; confirmación explícita | "Probar y tirar atrás fácil" |
| IA como sugerencia revisable, nunca ejecución automática | Seguridad y trazabilidad |
| ~~Avalonia para GUI~~ → Vite + React + TS, SPA servida por la API (UC-03) | Decisión confirmada por el usuario el 2026-12-04: componentes reutilizables (paquete npm `db-connection-panel` con Storybook), mejor editor (Monaco/CodeMirror) y presentación; **sin fundamentos de rendimiento en contra** (app I/O-bound). Avalonia convive hasta paridad; no se retira en este hito |

Fuente: `docs/COLA_EJECUCION.md` §4 y `docs/MAPEO.md`.

## Estado técnico actual

- **Issue #7 — GUI real:** implementado en `feat/gui-real` sobre el WIP autorizado. Especificado en `docs/use-cases/UC-01-gui-real.md`.
- **Verificación:** `dotnet build RewindDB.slnx` → **0 errores, 0 advertencias**; `dotnet test` → **45/45** (41 funcionales + 4 de rendimiento). Paridad de recursos verificada: 75 claves en ambos `.resx`. Smoke de CLI con `--culture en` correcto.
- **Correcciones aplicadas:** `Path` ambiguo, asignación `ScriptFile[]` → `List`, `ExecutePlan` recibía `List` en vez de `ExecutionPlan` (y el plan era `DryRun: true`), `Watermark` obsoleto, resumen duplicado/no localizado, trial sin cierre seguro.
- **Arquitectura reforzada:** `App` es el composition root; `MainWindow` depende de `Application` + puertos de `Domain`. Nuevos `UiDependencies` y `UiTextLocalizer` (cambio de cultura en caliente). `RewindDB.Ui.csproj` referencia `Application` explícitamente. `AVLN3001` suprimido con justificación: la ventana no se carga por URI XAML.
- **Issue #3 — i18n interna:** cerrado en GitHub. `ExecutePlan`/`RollbackRunner` ya usaban `ITextLocalizer` (`5e20187`); se localizaron los literales restantes de `TrialService` y `TrialRegistry` con 3 claves nuevas por idioma. Especificado en `UC-02`. Sin literales de UI en `Application` (sólo queda el prompt de IA en inglés, que no es UI).
- **Cambio de arquitectura de UI aprobado:** UC-03 (`docs/use-cases/UC-03-gui-react-spa.md`). SPA servida por la API, Avalonia en paralelo hasta paridad, `db-connection-panel` como paquete npm con Storybook. Backend hexagonal intacto.
- **Documentación viva:** `AGENT.md`, `TASKS.md`, `MIDDLE.md`, `docs/CHANGELOG.md`, `docs/use-cases/UC-01-gui-real.md`, `docs/use-cases/UC-02-i18n-mensajes-internos.md`, `docs/use-cases/UC-03-gui-react-spa.md`.

## Contexto activo / decisiones

1. ~~WIP Issue #7~~ **resuelto**: continuar y cerrar (autorizado por el usuario).
2. **Arquitectura:** confirmada por el usuario — mantener Clean + Hexagonal, sin React ni cambios estructurales.
3. **Scripts centralizados:** ruta real `E:\Damian\Proyectos\Agente`. Script reutilizable `check_resx_parity.py` registrado en `.opencode/tools/` y copiado a la carpeta central.
4. **Pendiente:** verificación manual de la GUI en escritorio (sin pantalla en este entorno) y elección del siguiente ítem del backlog. Sugerencia: Issue #5 (tests de integración opcionales con `Trait Category=Integration`). Issue #1 (publicación `v0.1.0`) requiere confirmación explícita antes de publicar.
5. **Dirección vigente:** ejecutar UC-03 por fases; Fase 1 = cimientos del proyecto web y CI con Node. No escribir código de producción de la GUI sin el UC aprobado (ya aprobado). Crear rama `feat/gui-react-spa` al iniciar la Fase 1.

## Reglas operativas del protocolo (resumen)

1. Evaluar arquitectura antes de cambiarla; proponer y pedir confirmación explícita.
2. Verificar `gh` y la estructura de documentos antes de desarrollar.
3. Especificar el caso de uso en `docs/use-cases/UC-XX-*.md` (incluido diagrama Mermaid/PlantUML) **antes** de escribir código de producción.
4. Revisar `MIDDLE.md` antes de implementar; trabajar sobre el ítem activo y su rama.
5. Al cerrar una unidad: actualizar TASKS → MIDDLE → AGENT → CHANGELOG y hacer commit (Conventional Commits).
6. Al terminar un hito: reinicio de sesión limpia; primer turno = leer sólo estos cuatro documentos.

## Índice de documentación

| Documento | Rol |
| --- | --- |
| `TASKS.md` | Plan por etapas, backlog / en progreso / completadas |
| `MIDDLE.md` | Contratos, DTOs, puertos y impacto entre capas |
| `docs/CHANGELOG.md` | Histórico cronológico y trazabilidad de cambios |
| `docs/use-cases/` | Especificaciones de uso + diagramas |
| `docs/COLA_EJECUCION.md` | Plan histórico Q1–Q5 (fuente de `TASKS.md`) |
| `docs/MAPEO.md` | Mapa monolito Python → capas |
| `docs/ISSUES_BORRADOR.md` | Borrador y correspondencia de los 7 issues de GitHub |
