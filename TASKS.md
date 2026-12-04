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
- [ ] Definir la ruta real de la carpeta central de scripts Python (placeholder del protocolo sin reemplazar). Mientras tanto: `scripts/` del repo.

## Etapa 2 — Documentación previa

- [x] Plantilla y convención de casos de uso en `docs/use-cases/README.md`.
- [x] `UC-01` para el Issue #7 (GUI real) — [`docs/use-cases/UC-01-gui-real.md`](docs/use-cases/UC-01-gui-real.md), con diagrama de secuencia.

---

## Backlog (issues abiertos en GitHub)

| Orden | GitHub | Ítem | Milestone | Estado |
| --- | --- | --- | --- | --- |
| 1 | #1 | Auditoría de secretos y publicación `v0.1.0` | v0.1.0 - Publicación | Backlog |
| 2 | #2 | Puertas de calidad en CI | v0.1.0 - Publicación | Backlog (parcial: CI existe) |
| 3 | #3 | Localizar mensajes internos de `ExecutePlan` y `RollbackRunner` | Backlog | Backlog |
| 4 | #4 | Extraer `AzureDevOpsRestClient` compartido | Backlog | Backlog |
| 5 | #5 | Tests de integración opcionales (`Trait Category=Integration`) | Backlog | Backlog |
| 6 | #6 | Ajustar recursos de alto contraste de Avalonia | v0.2.0 - GUI real | Backlog |
| 7 | #7 | Conectar la GUI real: diff, editor y resultados | v0.2.0 - GUI real | **Implementado en `feat/gui-real`** |

## En Progreso

- Verificación manual de la GUI en escritorio (sin pantalla en este entorno); `feat/gui-real` ya fue fusionada en `main` y pusheada.

## Completadas (hitos previos, detalle en `docs/COLA_EJECUCION.md`)

- [x] **Issue #7 — Conectar la GUI real:** UC-01, rama `feat/gui-real`, build 0/0 y 40/40 tests. Ver `MIDDLE.md` y `docs/CHANGELOG.md`.
- [x] Q1 — Impact Preview + Undo (`PreviewImpact`, `UndoApplied`, `CountRewrite`, CLI y API, 4 tests)
- [x] Q2 — IA gratuita (`IRollbackGenerator`, Ollama + Gemini, sanitización, prompt v1, 4 tests)
- [x] Q3 parcial — i18n (es-AR/en), temas Avalonia, 9 motores, 6 orígenes, API OpenAPI 3.1 + Swagger UI
- [x] Q5 parcial — CI con build, 40 tests, presupuestos de rendimiento y auditoría de secretos (`scripts/audit-secrets.sh`)

---

## Próximo ítem

Integrar la rama y elegir el siguiente ítem del backlog (sugerencia: Issue #3 — localizar mensajes internos de `ExecutePlan`/`RollbackRunner`, ahora que la UI ya usa `ITextLocalizer` en todo su flujo). Requiere su propio caso de uso antes de escribir código.
