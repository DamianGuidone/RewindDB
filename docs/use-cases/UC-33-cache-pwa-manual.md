# UC-33 — Caché PWA obsoleta y MANUAL_USUARIO atrasado

- **ID:** UC-33
- **Issue:** [#72](https://github.com/DamianGuidone/RewindDB/issues/72)
- **Rama:** `fix/sw-cache-manual` (desde `main`; Etapa 34)
- **Estado:** Implementado el 2026-12-08 · Caché v2 network-first y manual de usuario actualizado

## Diagnóstico (detectado por el usuario)

1. **La GUI nueva no se veía:** el service worker cacheaba el shell con nombre fijo `rewinddb-v1` en modo *cache-first*, incluyendo `/` e `/index.html`. Tras cada deploy, el navegador seguía sirviendo el `index.html` viejo (y sus assets cacheados) indefinidamente: UC-32 estaba mergeada y en el bundle, pero no llegaba al usuario con la PWA instalada.
2. **`docs/MANUAL_USUARIO.md` atrasado:** no se actualiza desde antes de UC-30; faltan rollback autogenerado desde la BD, diff contra la BD, vista Rollback, ejecutar selección, grilla de resultados, depuración por pasos, planes de ejecución y el manual guiado integrado (además cita «313 claves» cuando hay 447).

## Corrección

- `sw.js`: bump de caché a `rewinddb-v2` (la activación borra `v1`); las **navegaciones** (documento) van **network-first** con fallback a caché (así un deploy nuevo se ve en el próximo reload, y sin red sigue abriendo); los assets con hash continúan cache-first; `/api/*` nunca se cachea (sin cambios).
- `MANUAL_USUARIO.md`: §6.2/§6.4 (flujo actual + manual guiado), §9.1 (endpoints `/api/object-definition`, `/api/explain`, prueba con columnas, `/api/connections/test`, `/api/journal/list`), §12 (generar rollback desde la BD), §13 (447 claves) y receta A con los controles nuevos.

## Criterios de aceptación

- [x] Con la PWA instalada, un deploy nuevo se refleja al recargar (network-first en navegaciones) y las cachés viejas se eliminan al activar.
- [x] `MANUAL_USUARIO.md` describe el flujo actual completo (UC-30/31/32) y deja de citar cifras viejas.
- [x] Tests de la PWA actualizados; `npm test` (pwa 3/3) y build en verde con `sw.js` v2 en `dist`.
