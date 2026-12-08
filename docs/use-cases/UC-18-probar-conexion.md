# UC-18 — Probar conexión real y campos localizados

- **ID:** UC-18
- **Issue:** [#40](https://github.com/DamianGuidone/RewindDB/issues/40)
- **Rama:** `feat/probar-conexion` (desde `main`; Etapa 19 del plan de completitud)
- **Estado:** Implementado el 2026-12-07 · Prueba real verificada (SQLite OK / inválido 400)

## 0. Evaluación arquitectónica y criterio técnico

Endpoint aditivo mínimo sobre patrones existentes: `IDbProvider.OpenAsync` + `IDbSession.VerifyAsync` es exactamente lo que ya hacen trials y ejecución (`TrialService`/`ExecutePlan`). El nuevo `POST /api/connections/test` compone el perfil con el mismo `ToProfile(ConnectionDto)` de la API —la contraseña sigue resolviéndose en el servidor desde `REWINDDB_DB_PASSWORD`, nunca viaja en el body— abre, verifica y cierra, sin ejecutar SQL del usuario. La localización de campos del paquete se resuelve sin tocarlo: la SPA pasa su propio arreglo `fields` con etiquetas traducidas (el paquete ya acepta `fields` por props).

## Objetivo

1. El botón del panel de conexión **prueba de verdad** contra el motor elegido y muestra el resultado (o el error del proveedor, legible).
2. El resultado incluye si el DDL del motor es reversible o hace commit implícito.
3. Los campos del panel (servidor, base, usuario, timeouts) se muestran en el idioma de la GUI en es **y** en.

## Hallazgos

| Problema | Causa |
| --- | --- |
| El submit del panel no hace nada en la SPA | `ConnectionPanel` se usa sin `onSubmit` (sólo valida en cliente) y el botón dice «Aplicar» |
| Errores de conexión recién al probar/aplicar | No hay endpoint de verificación liviana |
| Labels de campos siempre en español | `defaultConnectionFields` del paquete tiene textos fijos; la SPA no pasa `fields` |

## Flujo principal

1. El usuario completa la conexión y pulsa **Probar conexión**.
2. La API abre la sesión con el proveedor, verifica y cierra; responde OK con nombre del motor y capacidad DDL.
3. La GUI muestra «\<Motor\> OK · DDL reversible / NO reversible» o el error del proveedor.
4. Con el idioma en inglés, todos los labels del panel se ven en inglés.

## Diseño detallado

### API aditiva

- `POST /api/connections/test` con `ConnectionDto` → `ConnectionTestResultDto { ProviderId, DisplayName, DdlReversible, Detail }`.
- Errores del proveedor → `400` ProblemDetails con su mensaje (sin secretos: el body nunca trae password).

### GUI

- `api.testConnection(connection)` en el cliente tipado.
- `ConnectionFields`: `onSubmit` → prueba con estado de carga (`loading` del panel) y mensaje de éxito/error bajo el panel; `labels.submit` pasa a *Probar conexión*; `fields` localizado (servidor/base/usuario/timeouts traducidos con claves existentes + dos nuevas de timeout).

## Criterios de aceptación

- [x] Con SQLite `:memory:` la prueba responde OK desde la GUI y muestra la reversibilidad DDL.
- [x] Con motor/servidor inválido, la GUI muestra el error del proveedor sin guardar nada (smoke HTTP: 400).
- [x] En inglés, los labels de campos del panel se ven en inglés (fields localizados desde la SPA).
- [x] `dotnet test` (71 + 3 omitidos), `npm test` **44/44**, builds y CI en verde; OpenAPI regenerado; 321 claves `.resx`.
