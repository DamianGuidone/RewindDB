# UC-15 — Tests de integración opcionales contra servicios reales

- **ID:** UC-15
- **Issue:** [#5](https://github.com/DamianGuidone/RewindDB/issues/5)
- **Rama:** `feat/tests-integracion` (desde `main`; cola T2)
- **Estado:** Implementado el 2026-12-07 · Gate por entorno y exclusión en CI verificados

## 0. Evaluación arquitectónica y criterio técnico

Sin cambios de producto: sólo tests. El proyecto usa **xUnit 2.9.3** (sin `Assert.Skip`, que es de v3), así que el gate se implementa con un `FactAttribute` derivado (`IntegrationFact`) que setea `Skip` cuando falta alguna variable de entorno requerida. La categoría se marca con el trait `Category=Integration` y la Puerta 4 de CI pasa a excluirla explícitamente (`Category!=Performance&Category!=Integration`), para que **nunca** corran en CI por defecto.

## Objetivo

Poder validar contra servicios reales (GitHub/Azure/GitLab) y contra un repo git local real cuando el entorno lo permite, sin que nada de eso frene el build por defecto ni necesite credenciales en CI.

## Actores

- Desarrollador con credenciales locales (variables de entorno, nunca commiteadas).
- CI (`quality-gates`): debe seguir verde sin credenciales y sin correr integración.

## Precondiciones

- UC-14 aplicado: CI con Puerta 4 funcional excluyendo `Performance` (esta UC suma `Integration` a la exclusión).
- Proveedores remotos ya ejercitados con handlers falsos (UC-13 y anteriores).

## Diseño detallado

- `tests/RewindDB.Tests/IntegrationFactAttribute.cs`: `FactAttribute` que recibe nombres de variables requeridas y pone `Skip = "Falta <VAR>…"` si alguna está vacía.
- `tests/RewindDB.Tests/IntegrationTests.cs` con `[Trait("Category", "Integration")]` a nivel clase:
  - **Git local real (sin red ni credenciales):** repo temporal con commit `.sql` vía LibGit2Sharp (mismo patrón que `MoreSourceProviderTests`); se ejercita `SourceProviderFactory.Create("git-local", …)` → `ListAsync`/`GetAsync` y se verifica el contenido traído. Sin gate de entorno: corre en local al pedir `Category=Integration`, y queda fuera de CI por el filtro.
  - **GitHub:** gate `REWINDDB_GITHUB_TOKEN` + `REWINDDB_GITHUB_OWNER` + `REWINDDB_GITHUB_REPO`; `github-branch` → `ListAsync` no nulo.
  - **Azure:** gate `REWINDDB_AZURE_ORG` + `REWINDDB_AZURE_PAT` + `REWINDDB_AZURE_PROJECT` + `REWINDDB_AZURE_REPOSITORY`; `azure-git-pr` → `ListAsync` no nulo.
  - **GitLab:** gate `REWINDDB_GITLAB_TOKEN` + `REWINDDB_GITLAB_PROJECT` (+ `REWINDDB_GITLAB_HOST` opcional); `gitlab-mr` → `ListAsync` no nulo.
  - Si el servicio no responde, el test falla con `Assert.Fail("El servicio no respondió: …")` capturando la excepción del proveedor.
- `.github/workflows/ci.yml`: Puerta 4 → `--filter "Category!=Performance&Category!=Integration"`.

## Fuera de alcance

- Correr integración en CI (ni siquiera con secrets: decisión del Issue #5, «ningún test de integración corre en CI por defecto»).
- Mockear más respuestas: eso ya está cubierto por los tests unitarios.

## Criterios de aceptación

- [x] `dotnet test` sin credenciales: verde (71 superados, 3 omitidos), con los remotos **omitidos (skipped)** y mensaje claro.
- [x] `dotnet test --filter Category=Integration` sin credenciales: Git local corre y pasa; remotos skipped (1 superado, 3 omitidos).
- [x] Con credenciales completas, cada remoto ejecuta su `ListAsync` real (o falla con mensaje claro si el servicio no responde). *(Sin credenciales reales en este entorno: verificado el mecanismo de gate/skip y el fallo claro por diseño; la corrida contra servicios reales queda para el entorno del usuario.)*
- [x] CI (Puerta 4) no ejecuta ningún test `Category=Integration` (filtro `Category!=Performance&Category!=Integration`).
- [x] Documentado en `MANUAL_USUARIO` §8 cómo correrlos.
