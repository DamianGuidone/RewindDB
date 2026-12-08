# UC-24 — Consola de pruebas completa

- **ID:** UC-24
- **Issue:** [#46](https://github.com/DamianGuidone/RewindDB/issues/46)
- **Rama:** `feat/consola-completa` (desde `main`; Paso 8 del plan, tomado ahora antes de UC-27/28)
- **Estado:** Implementado el 2026-12-07 · TTL visible, historial y CSV verificados

## 0. Evaluación arquitectónica y criterio técnico

El TTL ya existe en el servidor (`TrialService` + expiración por inactividad con `RewindDB:TrialIdleMinutes`, heartbeat en la SPA); esta UC lo hace visible exponiendo `ExpiresAtUtc` en `TrialDto` (aditivo, calculado desde `LastActivityAt` + el timeout que ya conoce el servicio). El resto es estado local del panel: historial de ejecuciones de la sesión en memoria, re-ejecución desde ese historial y exportación CSV en cliente, como el preview (UC-23). Sin endpoints nuevos de ejecución.

## Objetivo

1. **TTL visible:** cuenta regresiva `mm:ss` junto al estado de la prueba; se reinicia con cada heartbeat/execución exitosa (la actividad del servidor la extiende igual).
2. **Historial de la sesión:** cada ejecución queda registrada (hora, primera línea, sentencias, errores) con botón *Repetir* que re-ejecuta ese SQL en la prueba abierta.
3. **Exportar resultados** de la última ejecución a CSV (sentencia, elapsed, error, filas).

## Hallazgos

| Hoy | Problema |
| --- | --- |
| El TTL es invisible (sólo el texto fijo `WebTrialTtl`) | La prueba puede expirar mientras se mira sin aviso previo |
| Sólo queda el último resultado | Re-correr lo anterior exige reescribirlo en el editor |
| Sin exportación | Los resultados no se pueden adjuntar ni comparar |

## Flujo principal

1. **Probar (abrir transacción)** → la barra muestra `Expira en m:ss` decreciendo.
2. **Ejecutar sentencias** (botón o señal del editor) → tabla como hoy + fila nueva en el historial de sesión.
3. **Repetir** en una fila del historial → re-ejecuta ese SQL (si no hay prueba abierta, primero hay que abrirla).
4. **Exportar CSV** → descarga con una fila por sentencia.

## Diseño detallado

### Backend aditivo

- `TrialService.IdleTimeout` expuesto (misma config de hoy).
- `TrialDto` suma `ExpiresAtUtc = LastActivityAt + IdleTimeout` en la respuesta de alta.

### GUI (`TrialPanel`)

- Estado `expiresAt` (ms) + duración derivada; intervalo de 1 s que recalcula el resto; al heartbeat OK y a cada ejecución OK se recalcula desde `Date.now() + duración`.
- `sessionHistory: { at, sql, statements, errors }[]` (máx. 10, memoria del panel); botón *Repetir* por fila deshabilitado sin prueba.
- *Exportar CSV* con el patrón de UC-23 (Blob + anchor), sólo con resultado presente.

## Criterios de aceptación

- [x] Al abrir la prueba se ve `Expira en m:ss` decreciendo; heartbeat/execución lo renuevan.
- [x] Cada ejecución deja su fila en el historial y *Repetir* la re-ejecuta en la prueba abierta.
- [x] Exportar descarga el CSV de la última ejecución (sentencia/elapsed/error/filas).
- [x] `npm test` **61/61**, `dotnet test` 73+3 omitidos, builds y CI en verde; OpenAPI regenerado; smoke de `expiresAtUtc`; 361 claves `.resx`.
