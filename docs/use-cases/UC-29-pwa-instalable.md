# UC-29 — Decisión escritorio/PWA y PWA instalable

- **ID:** UC-29
- **Issue:** [#51](https://github.com/DamianGuidone/RewindDB/issues/51)
- **Rama:** `feat/pwa-instalable` (desde `main`; Etapa 30, última del plan de completitud)
- **Estado:** Implementado el 2026-12-07 · PWA instalable en el paquete (manifest + SW + íconos)
- **Gate:** cumplido — el usuario eligió «PWA instalable (recomendado)» entre las opciones presentadas.

## Decisión (registro)

| Opción | Evaluación |
| --- | --- |
| **PWA instalable** ✔ elegida | Manifest + íconos + service worker: instalable desde el navegador con icono propio y ventana standalone, **cero runtime nuevo** (la API .NET local sigue siendo el backend, servida por la API misma). Costo bajo, reversible. |
| Tauri | Mejor adaptación nativa en teoría, pero suma toolchain Rust, sidecar .NET auto-contenido (~150 MB+), firma/notarización y pipeline de updates. Diferido: reevaluar si hay usuarios que lo pidan. |
| Electron | Como Tauri pero con runtime Chromium propio encima; sin ventaja sobre Tauri para este caso. Descartada. |
| Seguir sólo navegador | Queda como base: la PWA se sirve desde la misma API local; sin PWA instalada la app sigue funcionando igual. |

## Objetivo de esta UC (alcance PWA)

1. `manifest.webmanifest` (nombre, `standalone`, colores de la app, íconos 192/512 + maskable).
2. `sw.js`: **nunca cachea `/api/*`** (red siempre); assets estáticos cache-first con versionado de caché; limpieza de cachés viejas al activar.
3. Registro del SW sólo en build de producción (`import.meta.env.PROD`) para no interferir con el dev server de Vite.
4. Íconos generados (192/512/maskable) en `public/`.

La API .NET local continúa siendo requisito para trabajar (igual que hoy): la PWA aporta instalabilidad y shell cacheado, no reemplaza el backend.

## Criterios de aceptación

- [x] El HTML enlaza el manifest y el theme-color; el SW se registra en producción.
- [x] `/api/*` nunca se cachea; los assets se sirven cache-first tras la primera visita.
- [x] Manifest válido con íconos 192/512 (+maskable) presentes en el paquete (generados por programa con PIL: cilindro + flecha rewind).
- [x] `npm test` **67/67**, builds y CI en verde; decisión registrada arriba.
