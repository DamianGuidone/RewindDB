# UC-41b — Presets de layout, restablecer y reordenar pestañas entre zonas (paso 23)

- **ID:** UC-41b
- **Issue:** [#101](https://github.com/DamianGuidone/RewindDB/issues/101) · Cola #83 · Plan `docs/PLAN_LAYOUT_ESCRITORIO.md`
- **Rama:** `feat/layout-presets-pestanas` (desde `main`; Etapa 48)
- **Estado:** Implementado el 2026-12-08 · Presets, restablecer y pestañas entre zonas verificados

## Objetivo

Cerrar UC-41: además del docking por arrastre de headers (UC-41a), el usuario puede **reordenar pestañas** dentro de su grupo y **moverlas entre zonas**, aplicar **presets de layout** (Secuencia, Escritura, Ejecución) y **restablecer** el layout a los defaults. Todo persiste en `rewinddb.layout.v1`.

## Diseño detallado

### Modelo (compatible hacia atrás, misma clave v1)

- **Pestañas lógicas:** `files`, `sources`, `snippets`, `connection`, `history` (grupo explorador `left`) y `execution` (grupo inferior `bottom`). Los paneles sueltos (Plan, detalle, Preview/IA, Consola de pruebas) no son pestañas de estos grupos y no cambian.
- **`LayoutState.tabOrder: string[]`** (orden global) y **`tabGroup: Record<tabId, 'left'|'bottom'>`** (grupo destino). Defaults seguros: pestaña desconocida o inválida → default; faltantes se completan. Funciones puras: `moveTabToGroup` (mueve al final del otro grupo; **un grupo nunca queda vacío**: si es la última pestaña, no-op), `reorderTabInGroup` (índice dentro del grupo), `withTabState`.
- **Render dirigido por grupo:** cada contenedor (explorador / inferior) renderiza las pestañas asignadas a su grupo, en `tabOrder`; la activa es la preferida (`sideView`/`bottomTab`) si sigue en el grupo, o la primera. Al mover una pestaña de grupo se activa en destino y el origen activa la primera restante. El contenido al cambiar de grupo se remonta en el nuevo contenedor (su estado de datos vive en `App`); dentro del grupo sigue montado con `hidden` como hoy.
- **Reordenar:** arrastre por puntero sobre la pestaña (mismo patrón probado: umbral 4px, listeners en `window`, destino por `[data-tab-id]` con clase de inserción) y **Alt+←/→** sobre la pestaña enfocada (accesible por teclado). Persiste al soltar/commit.
- **Mover entre zonas:** botón `↗` por pestaña («Mover pestaña {X} a otra zona…») que abre `DockDropOverlay` en modo pestaña: sólo habilitadas las zonas actuales de los dos grupos (la del contenedor explorador y la del inferior); clic en la zona destino asigna la pestaña a ese grupo (al final, activada) y abre el contenedor destino si estaba cerrado. `Esc` cancela. `DockDropOverlay` suma `disabledZones` opcional (default: centro, como UC-41a).
- **Foco/toggles:** `focusPanel`/`togglePanel`/menú Ver resuelven el grupo actual de la pestaña: activan en su grupo y abren su contenedor.

### Presets y restablecer

- `LAYOUT_PRESETS` en `layoutState.ts`: `sequence` (Plan derecha abierto, explorador e inferior abiertos, medios cerrados), `writing` (explorador + detalle abiertos, Plan/Preview/inferiores cerrados: editor protagonista), `execution` (Plan + Preview/IA + inferior + Consola abiertos, explorador cerrado). Cada preset fija los 6 paneles (zona, apertura, pin, tamaño) y **restablece pestañas a los defaults**; conserva la barra de tareas (los presets de barra son UC-39b). `layoutWithPreset` es pura.
- **Restablecer layout:** `defaultLayoutState()` completo + pestañas activas por defecto, con confirmación (`window.confirm`) porque descarta la personalización.
- **Superficie única:** comandos nuevos en el `Command[]` de `App` (`preset-layout-sequence`, `preset-layout-writing`, `preset-layout-execution`, `reset-layout`) → aparecen en menú **Ver** (sección «Presets de layout») y en la paleta `Ctrl+Shift+P`, sin duplicar lógica (UC-42).

## Criterios de aceptación

- [x] Menú Ver y paleta ofrecen Secuencia/Escritura/Ejecución y Restablecer; aplicar un preset reconfigura paneles y persiste; restablecer vuelve a defaults tras confirmar.
- [x] Arrastrar una pestaña (o Alt+←/→) la reordena dentro de su grupo y persiste.
- [x] El botón de mover abre el overlay con las zonas de los dos grupos; soltar/clic en la otra zona mueve la pestaña ahí (activada, contenedor abierto); `Esc` cancela; el último del grupo no se mueve.
- [x] Layout guardado sin los campos nuevos (v1 anterior) carga con defaults de pestañas sin romper.
- [x] `npm test` y build en verde; textos nuevos desde `.resx` (509 claves); menú Ver verificado visualmente.
