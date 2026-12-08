# UC-39b — Personalizar la barra de tareas (paso 17)

- **ID:** UC-39b
- **Issue:** [#89](https://github.com/DamianGuidone/RewindDB/issues/89) · Cola #83 · Plan `docs/PLAN_LAYOUT_ESCRITORIO.md`
- **Rama:** `feat/taskbar-personalizar` (desde `main`; Etapa 42)
- **Estado:** Implementado el 2026-12-08 · Personalización de la barra verificada

## Objetivo

Que el usuario cree y modifique **su** barra de tareas: qué accesos se ven, en qué orden, y con qué preset arranca —sin perder nunca el estado de los paneles (siguen en el layout v1; quitar un acceso de la barra no toca el panel).

## Diseño detallado

- **Catálogo de accesos** (`App`): paneles (`files…history`, excepto `editor` que no se muestra/oculta) + comandos (`palette`, `manual`). Cada entrada sabe su etiqueta, ícono y (si es panel) su estado activo.
- **`TaskBar` modo personalizar:** botón «Personalizar» que alterna el editor de la barra:
  - cada acceso muestra **×** (quitar), **↑** y **↓** (mover; accesible por teclado);
  - **drag por puntero** desde el propio acceso para reordenar (mismo patrón que la secuencia: listeners en `window`, commit al soltar);
  - menú **«Agregar acceso»** con los ítems del catálogo que no están en la barra;
  - **presets:** *Mínima* (plan, execution, manual), *Trabajo* (default UC-39a), *Completa* (todos) y **Restablecer barra** (= default).
- **Persistencia:** `layout.taskBar` (ids en orden) vía `withTaskBar`; el resto del layout no cambia. Una barra vacía es válida (sólo queda el botón Personalizar).
- Sin tocar el comportamiento de los toggles (UC-39a): en modo normal la barra se comporta igual.

## Criterios de aceptación

- [x] Se puede quitar, reordenar (botones y arrastre) y agregar accesos; todo persiste entre sesiones.
- [x] Los presets Mínima/Trabajo/Completa y Restablecer funcionan.
- [x] Quitar un acceso no altera el panel: al volver a agregarlo, el panel está como estaba.
- [x] `npm test` **101/101** y build en verde; textos nuevos desde `.resx` (475 claves); modo personalizar verificado visualmente.
