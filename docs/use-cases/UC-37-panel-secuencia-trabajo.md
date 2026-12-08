# UC-37 — Panel de secuencia como panel de trabajo, drag por puntero y resaltados

- **ID:** UC-37
- **Issue:** [#79](https://github.com/DamianGuidone/RewindDB/issues/79)
- **Rama:** `feat/panel-secuencia-trabajo` (desde `main`; Etapa 38)
- **Estado:** Implementado el 2026-12-08 · Panel de trabajo, drag por puntero y resaltados verificados (tests + mouse real vía CDP)

## Objetivo (pedido del usuario)

El listado «parece estar bastante bien, pero debería presentarse en un panel aparte como panel de trabajo, ya que es importante; mejoremos los resaltados de colores, ya que es algo serio pero es necesario resaltar para el usuario algunas cosas; el drag and drop no funciona».

Tres correcciones concretas:

1. **Panel de trabajo propio:** el Plan sale de la barra lateral angosta (280px, tabla cortada) y pasa al área principal, sobre el editor, colapsable, con encabezado propio, conteo y scroll interno con encabezados fijos. Es la secuencia que vas a ejecutar: merece superficie completa.
2. **Drag que funciona:** el `draggable` HTML5 sobre `<tr>` no arrastra en el navegador (choca con checkbox/links/selección de texto de la fila). Se reemplaza por **arrastre por puntero** iniciado sólo desde el handle (⠿): captura del puntero, línea de inserción visible entre filas, commit al soltar; los botones ↑/↓ quedan como alternativa accesible.
3. **Resaltados serios pero legibles** (color + forma, nunca sólo color):
   - fila **seleccionada para ejecutar**: fondo suave + número de secuencia como badge relleno;
   - fila **abierta en el editor**: barra lateral de acento + fondo elevado;
   - rollback: chip «con rollback» (éxito), chip «sin rollback» (advertencia, con borde), chip «borrador listo» (éxito);
   - grupos de carpeta: banda marcada con conteo;
   - durante el arrastre: fila origen atenuada y línea de inserción sólida.

## Diseño detallado

- `App`: `plan` deja de ser `SideViewId` (sale de la barra lateral y sus tabs); el panel Plan se renderiza en `.main-view` como `.work-panel` (encabezado con ícono, título, conteo, ayuda y toggle colapsar/mostrar persistido en `localStorage`). El botón de actividad «Plan» lo despliega y desplaza hasta él (`focusPanel('plan')` nuevo).
- `PlanPanel`: prop `showHeading` (en el panel de trabajo el encabezado lo pone el shell); tabla en contenedor con scroll (`.plan-table-wrap`, `thead` fijo); rutas con ellipsis y `title` completo.
- Drag por puntero en `PlanPanel`: `onPointerDown` en el handle → listeners `pointermove`/`pointerup`/`pointercancel` en `window` mientras dura; índice de inserción calculado contra los rect de cada fila (`data-path`); al soltar se confirma con `onReorder`. `touch-action: none` en el handle.
- Textos nuevos desde `.resx`; sin cambios de API (el orden ya se respeta en backend desde UC-35).

## Criterios de aceptación

- [x] La secuencia se trabaja en un panel del área principal, colapsable, sin depender de la barra lateral angosta.
- [x] Arrastrar desde el handle reordena (test de puntero + drag real con mouse vía CDP: `01_ventas` quedó segunda), muestra línea de inserción y persiste el orden; ↑/↓ siguen funcionando.
- [x] Los estados (seleccionado, abierto, con/sin rollback, borrador) se distinguen por color + borde/forma.
- [x] `npm test` **84/84** y build en verde; textos nuevos desde `.resx` (457 claves); capturas recapturadas con la interfaz nueva.
