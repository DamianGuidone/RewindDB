# UC-14 — Puerta Node en CI y verificación de presupuestos

- **ID:** UC-14
- **Issue:** [#2](https://github.com/DamianGuidone/RewindDB/issues/2)
- **Rama:** `feat/ci-puerta-node` (desde `main`; Etapa 12–14 ya mergeadas, cola T1)
- **Estado:** Implementado el 2026-12-07 · Puerta Node + paquete en CI y run completo en verde

## 0. Evaluación arquitectónica y criterio técnico

Sin cambios de producto: esto es infraestructura de calidad. El workflow `quality-gates` ya corre las puertas .NET (secretos, build `-warnaserror`, funcionales y presupuestos de rendimiento) pero **nunca ejercita la SPA**: `npm test`/`npm run build` sólo corrían en local. Se agrega la Puerta 2 (Node) en el mismo job, con caché de npm, para que un rojo de TypeScript/tests/build frene el merge igual que un rojo de .NET.

## Auditoría previa (estado al 2026-12-07)

| Puerta del Issue #2 | Estado |
| --- | --- |
| Auditoría de secretos | ✔ `scripts/audit-secrets.sh` (Puerta 1) |
| Build 0 advertencias | ✔ `dotnet build -warnaserror` (Puerta 3) |
| Tests funcionales | ✔ Puerta 4 (`Category!=Performance`) |
| Presupuestos: 5.000 scripts < 2 s | ✔ `PerformanceTests.Cargar5000Scripts_MenosDe2Segundos` (Puerta 5) |
| Presupuestos: plan < 500 ms | ✔ `CalcularPlan_MenosDe500Milisegundos` |
| Presupuestos: 1.000 scripts < 60 s | ✔ `Aplicar1000Scripts_MenosDe60Segundos` |
| Presupuestos: cancelación < 100 ms | ✔ `Cancelacion_MenosDe100Milisegundos` |
| SPA: tests + build | ✘ **falta: es esta UC** |

## Objetivo

Que GitHub Actions corra, sin credenciales: auditoría de secretos, Node (SPA completa), build .NET, tests funcionales y presupuestos de rendimiento — todo en verde en el PR.

## Diseño detallado

- `.github/workflows/ci.yml`: pasos nuevos tras la Puerta 1:
  - `actions/setup-node@v4` con `node-version: 24` y `cache: npm` (`cache-dependency-path: src/RewindDB.Web/package-lock.json`).
  - **Puerta 2 - SPA (TypeScript, tests y build)**: `npm ci && npm test && npm run build` en `src/RewindDB.Web`.
- Sin cambios en las puertas .NET existentes ni en los presupuestos.
- **Hallazgo del primer run (2026-12-07):** en un checkout limpio la SPA no resuelve `@rewinddb/db-connection-panel` porque su `dist/` está gitignoreado y su `package.json` apunta ahí. La Puerta 2 incluye entonces, antes de la SPA: `npm ci && npm test && npm run build` en `packages/db-connection-panel` (de paso, sus tests también quedan en CI).

## Riesgo conocido y mitigación

Los presupuestos son absolutos (`Stopwatch`) y el runner puede ser más lento que la máquina local.

**Episodio real (primer run):** la Puerta 2 pasó entera, pero `Cancelacion_MenosDe100Milisegundos` falló en el runner con «No exception was thrown»: el test cancelaba por tiempo fijo (20 ms) y el runner rápido terminaba los 1.000 scripts antes. Corrección: cancelación **determinista** vía un `CancellingReporter` que cancela al primer script reportado. El presupuesto de 100 ms no se tocó.

## Criterios de aceptación

- [x] El workflow corre la Puerta 2 (Node) antes del build .NET.
- [x] Run de Actions del PR en verde completo (run `47947509959`, 2m14s), incluidos los 4 presupuestos y los tests del paquete.
- [x] `dotnet test` (Release, Performance 4/4) y `npm test` locales verdes sin credenciales.
- [x] Issue #2 cerrado con el link al run.
