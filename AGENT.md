# AGENT.md — Estado global del proyecto RewindDB v1

Última actualización: 2026-12-04

- **Repositorio:** https://github.com/DamianGuidone/RewindDB
- **Ruta local:** `E:\Damian\Proyectos\ApplyDB\ApplyDBv1.0.0_Nuevo\v1`
- **Rama:** `main` (alineada con `origin/main`; HEAD `c9d2860`)
- **Stack:** .NET 10 (`RewindDB.slnx`, 7 proyectos), Avalonia 12.2.1, Python 3.14 (scripts), GitHub CLI 2.106.0 autenticado.

## Arquitectura vigente

**Clean Architecture + Ports & Adapters (Hexagonal), casos de uso estilo CQRS ligero.** No se propone cambio estructural: para una herramienta multi-motor que corre en CLI, API y GUI sobre un journal local, microservicios/serverless serían sobre-ingeniería y un CQRS con buses no aporta hoy.

```
Domain      Entidades + puertos (IDbProvider, IScriptRepository, IClock, ITextLocalizer, …)
Application UseCases (ExecutePlan, TrialService, PreviewImpact, UndoApplied, SuggestRollback, …)
Infrastructure 9 motores, 6 orígenes, IA (Ollama/Gemini), i18n, persistencia
Cli / Api / Ui  Adaptadores de entrega (dotnet tool / Minimal APIs+OpenAPI / Avalonia)
```

**Nota:** el protocolo general habla de "React", pero este proyecto **no tiene frontend web**; la UI es Avalonia. `MIDDLE.md` es el mapa de influencias equivalente a hooks/servicios/componentes.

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
| Avalonia para GUI | Temas nativos y multiplataforma |

Fuente: `docs/COLA_EJECUCION.md` §4 y `docs/MAPEO.md`.

## Estado técnico actual

- **HEAD (`main`):** build limpio, 40 tests (36 funcionales + 4 de rendimiento) según `docs/COLA_EJECUCION.md` y release notes.
- **Working tree:** WIP **sin commitear** correspondiente al Issue **#7 — Conectar la GUI real** (`MainWindow.axaml`, `MainWindow.axaml.cs`, 2 archivos `.resx`, `UiProgressReporter.cs` nuevo). **No compila:** 5 errores (CS0104 ×2, CS0029, CS1503 — warning CS0618 ×3) y un problema funcional: el plan se arma con `DryRun: true`, por lo que "Apply" omitiría todos los scripts. **No fue tocado por el agente; requiere autorización del usuario antes de modificarlo o commitearlo.**
- **Documentación viva creada hoy:** `AGENT.md`, `TASKS.md`, `MIDDLE.md`, `docs/CHANGELOG.md`, `docs/use-cases/README.md`.

## Contexto activo / decisiones pendientes

1. **WIP Issue #7:** continuar y cerrar / sólo documentar / derivar a otro módulo.
2. **Arquitectura:** confirmar mantener la vigente (recomendado) o evaluar un cambio.
3. **Scripts centralizados:** el placeholder del protocolo (`/ruta/local/de/ejemplo/opencode-tools`) aún no fue reemplazado por la ruta real; mientras tanto, los scripts de ayuda se registran en `scripts/` del repo.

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
