# UC-17 — Shell y barra de estado profesionales

- **ID:** UC-17
- **Issue:** [#39](https://github.com/DamianGuidone/RewindDB/issues/39)
- **Rama:** `feat/shell-estado-profesional` (desde `main`; Etapa 18 del plan de completitud)
- **Estado:** Implementado el 2026-12-07 · Barra accionable y preferencias persistidas verificadas

## 0. Evaluación arquitectónica y criterio técnico

Sólo presentación en la SPA: reutiliza `focusPanel`, `saveScript` y el estado ya existente en `App` (`catalog`, `connection`, `workspace`, `editorDirty`, `error`). Las preferencias del editor son estado local persistido en `localStorage` (mismo patrón que workspace/cultura/contraste) y se pasan por props a `SqlEditor`/`MonacoView`; sin cambios de API ni de contratos.

## Objetivo

1. **Barra de estado accionable:** cada indicador lleva a su panel (motor/base → *Conexión*; seleccionados → *Plan*; «Cambios sin guardar» guarda el script) y un error de API ofrece **Reintentar** ahí mismo.
2. **Preferencias del editor persistidas:** tamaño de fuente, ajuste de línea y minimapa configurables desde la barra del editor y recordados entre sesiones.

## Hallazgos (relevamiento del plan de completitud)

| Hoy | Problema |
| --- | --- |
| Status bar muestra salud/motor/base/selección/dirty como texto | Nada es accionable; para cambiar de conexión hay que buscar la pestaña |
| `fontSize: 13`, minimapa siempre activo en `MonacoView` | Sin manera de ajustar la lectura; nada persiste |

## Flujo principal

1. El usuario mira la barra de estado: motor/base actuales, N de M seleccionados y estado de guardado.
2. Clic en *Motor/Base* → se abre *Conexión*; clic en el conteo → *Plan*; clic en *Cambios sin guardar* → guarda el script abierto.
3. Si la API falló, la barra muestra **Reintentar** (mismo efecto que el banner actual).
4. En la barra del editor cambia tamaño de fuente / ajuste / minimapa: Monaco lo aplica al instante y queda guardado para la próxima sesión.

## Diseño detallado

- **Status bar** (`App.tsx`): motor/base y conteo pasan de `<span>` a `<button class="status-link">` con `focusPanel('connection'|'plan')`; el estado dirty es botón *Guardar* cuando hay script abierto con cambios; si `error` está presente, botón *Reintentar* (`setAttempt(a+1)`).
- **Preferencias**: `editorPrefs` en `App` (`{fontSize, wordWrap, minimap}`, default `13/false/true`), leídas de/validadas contra `localStorage['rewinddb.editorPrefs']` y guardadas en cada cambio.
- **UI**: fila `.editor-prefs` sobre el área de código (select de fuente 11–18, checkboxes de ajuste y minimapa), siempre visible.
- **Monaco**: `SqlEditor`/`MonacoView` reciben `fontSize`, `wordWrap`, `minimap` y los aplican en `options` (fallback de tests sin cambios).

## Criterios de aceptación

- [x] Motor/Base y el conteo de selección abren su panel al hacer clic; «Cambios sin guardar» guarda el script.
- [x] Con error de API, la barra de estado ofrece Reintentar.
- [x] Fuente/ajuste/minimapa se configuran desde el editor, aplican al instante y persisten tras recargar.
- [x] `npm test` **43/43** y `npm run build` OK; textos nuevos desde `.resx` (316 claves).
