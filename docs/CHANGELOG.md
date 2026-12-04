# CHANGELOG / HISTORY — RewindDB v1

Documento maestro cronológico. Cada entrada enlaza caso de uso, issue, rama o commit cuando aplica.

## 2026-12-04 — Adopción del protocolo de trabajo y documentación viva

- Registro de evaluación arquitectónica: se mantiene Clean Architecture + Ports & Adapters; no se adopta React (la UI es Avalonia) ni se proponen cambios estructurales. Ver `AGENT.md`.
- Verificación de GitHub CLI (v2.106.0, autenticado) y de los 7 issues abiertos; sin duplicados.
- Creación de `AGENT.md`, `TASKS.md`, `MIDDLE.md`, `docs/CHANGELOG.md` y `docs/use-cases/README.md`.
- Detección de WIP sin commitear del Issue #7 (GUI real) con 5 errores de compilación y 3 warnings; registrado en `TASKS.md` y `MIDDLE.md` **sin ser modificado**.
- Commit `docs(...)` con los cinco documentos vivos. El WIP del usuario queda intacto y sin commitear, a la espera de su decisión.

## 2026-12-02 — API, Impact Preview + Undo e IA gratuita

- `feat(api)`: Minimal APIs, OpenAPI 3.1 en `/openapi/v1.json` y Swagger UI en `/swagger` (`5bc62f0`).
- `feat(preview/undo)`: `PreviewImpact`, `UndoApplied`, `CountRewrite`, limpieza de journal; CLI `preview`/`undo` y endpoints `/api/preview`, `/api/undo`. Casos de uso Q1 en `docs/COLA_EJECUCION.md`.
- `feat(ai)`: `IRollbackGenerator`, Ollama local (default) y Gemini opt-in, sanitización y prompt en `docs/prompts/rollback-v1.txt`; sugerencias nunca ejecutadas automáticamente (Q2).
- `docs`: manual de usuario, entornos Docker y mapa técnico publicado en GitHub Pages (`cc6656d`, `5f02186`, `446072b`, `c9d2860`).
- Estado: 40 tests (36 funcionales + 4 de rendimiento), build 0 errores / 0 advertencias en `main`.

## 2026-12-01 — Núcleo de la herramienta

- `feat(domain/application)`: entidades, puertos y casos de uso de ejecución, trial, preview, undo e IA (`b011dbc`).
- `feat(infrastructure)`: nueve motores de BD, journal de idempotencia `rewinddb_journal`, `IClock`, repositorios de archivos y configuración JSON (`3d590b0`, `8184d6d`).
- `feat(sources)`: Azure shelvesets, Azure Git PR, GitHub rama/PR, GitLab MR y git local (`f0245a4`).
- `feat(ui/cli)`: i18n es-AR/en, temas Avalonia y comandos `rewind` (`d5d727a`, `1d918ab`).
- `test`: dominio, motores, orígenes, rendimiento e IA sin red real (`6694718`).

## Convención de entradas futuras

```
## YYYY-MM-DD — <ítulo corto>
- tipo(alcance): qué cambió — UC-XX, Issue GitHub #N, rama, commit
- Impacto: contratos/entidades/endpoints/componentes (ver MIDDLE.md)
- Verificación: dotnet build / dotnet test / criterio de aceptación
```
