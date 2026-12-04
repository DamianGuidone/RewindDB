# TASKS.md — Plan de trabajo RewindDB v1

Última actualización: 2026-12-04

Convención: **Backlog → En Progreso → Completadas**. Un ítem sólo pasa a "En Progreso" cuando tiene caso de uso en `docs/use-cases/` y rama asignada (si se aisló).

---

## Etapa 0 — Evaluación arquitectónica

- [x] Evaluar si la arquitectura por defecto aplica → **no aplica React**; arquitectura vigente (Clean + Hexagonal) es adecuada; sin cambio propuesto. Registrado en `AGENT.md`.

## Etapa 1 — Verificación y herramientas

- [x] Verificar `gh`: v2.106.0, autenticado (`DamianGuidone`, scopes `repo`, `workflow`). 7 issues abiertos, sin duplicados.
- [x] Verificar toolchain: .NET 10.0.402 / 8.0.416, Python 3.14.
- [x] Verificar/crear documentos vivos: `AGENT.md`, `TASKS.md`, `MIDDLE.md`, `docs/CHANGELOG.md`, `docs/use-cases/`.
- [x] Definir la ruta real de la carpeta central de scripts Python: `E:\Damian\Proyectos\Agente`. `check_resx_parity.py` registrado en `.opencode/tools/` y copiado allí.

## Etapa 2 — Documentación previa

- [x] Plantilla y convención de casos de uso en `docs/use-cases/README.md`.
- [x] `UC-01` para el Issue #7 (GUI real) — [`docs/use-cases/UC-01-gui-real.md`](docs/use-cases/UC-01-gui-real.md), con diagrama de secuencia.
- [x] `UC-02` para el Issue #3 (i18n interna) — [`docs/use-cases/UC-02-i18n-mensajes-internos.md`](docs/use-cases/UC-02-i18n-mensajes-internos.md), con diagrama de secuencia.

---

## Backlog (issues abiertos en GitHub)

| Orden | GitHub | Ítem | Milestone | Estado |
| --- | --- | --- | --- | --- |
| 1 | #1 | Auditoría de secretos y publicación `v0.1.0` | v0.1.0 - Publicación | Backlog |
| 2 | #2 | Puertas de calidad en CI | v0.1.0 - Publicación | Backlog (parcial: CI existe) |
| 4 | #4 | Extraer `AzureDevOpsRestClient` compartido | Backlog | Backlog |
| 5 | #5 | Tests de integración opcionales (`Trait Category=Integration`) | Backlog | Backlog |
| 6 | #6 | Ajustar recursos de alto contraste de Avalonia | v0.2.0 - GUI real | Backlog |

## En Progreso

- Verificación manual de la GUI en escritorio (sin pantalla en este entorno); `feat/gui-real` ya fue fusionada en `main` y pusheada.

## Completadas (hitos previos, detalle en `docs/COLA_EJECUCION.md`)

- [x] **Issue #3 — Localizar mensajes internos:** UC-02, rama `fix/i18n-mensajes-internos`, build 0/0, 45/45 tests, 75 claves en paridad. `ExecutePlan`/`RollbackRunner` ya estaban localizados (`5e20187`); se terminó `TrialService`/`TrialRegistry` y se cerró el issue. Ver `MIDDLE.md` y `docs/CHANGELOG.md`.
- [x] **Issue #7 — Conectar la GUI real:** UC-01, rama `feat/gui-real`, build 0/0 y 40/40 tests. Ver `MIDDLE.md` y `docs/CHANGELOG.md`.
- [x] Q1 — Impact Preview + Undo (`PreviewImpact`, `UndoApplied`, `CountRewrite`, CLI y API, 4 tests)
- [x] Q2 — IA gratuita (`IRollbackGenerator`, Ollama + Gemini, sanitización, prompt v1, 4 tests)
- [x] Q3 parcial — i18n (es-AR/en), temas Avalonia, 9 motores, 6 orígenes, API OpenAPI 3.1 + Swagger UI
- [x] Q5 parcial — CI con build, 40 tests, presupuestos de rendimiento y auditoría de secretos (`scripts/audit-secrets.sh`)

---

## Próximo ítem

Siguiente sugerencia: **Issue #5 — tests de integración opcionales** (`Trait Category=Integration`, desactivados por defecto), que no requiere red real para el pipeline. El Issue #1 (auditoría de secretos y publicación `v0.1.0`) queda condicionado a confirmación explícita antes de publicar. Todo ítem requiere su caso de uso antes de escribir código.
