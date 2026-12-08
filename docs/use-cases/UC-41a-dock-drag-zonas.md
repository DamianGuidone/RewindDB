# UC-41a — Docking por arrastre entre zonas (paso 22)

- **ID:** UC-41a
- **Issue:** [#99](https://github.com/DamianGuidone/RewindDB/issues/99) · Cola #83 · Plan `docs/PLAN_LAYOUT_ESCRITORIO.md`
- **Rama:** `feat/dock-drag-zonas` (desde `main`; Etapa 47)
- **Estado:** Implementado el 2026-12-08 · Docking por arrastre verificado

## Objetivo

Mover paneles **arrastrando su header** a cualquier zona, como en Visual Studio: al arrastrar aparece un overlay con las zonas disponibles y la **vista previa** de inserción; al soltar, el panel cambia de zona en el layout v1 **sin remontar su contenido** (el estado vive en `App`, el panel sólo cambia de slot).

## Diseño detallado

- **`DockPanel` drag:** prop opcional `onZoneChange?: (zone: DockZone) => void`. Si está presente, el header (zona del título) inicia el arrastre por puntero (mismo patrón probado: listeners en `window`, umbral de 4px para no interferir con clics). Durante el arrastre, `App` muestra `DockDropOverlay`: grilla de las 7 zonas sobre el área de trabajo; la zona bajo el puntero se resalta y `center` se marca no disponible. Al soltar sobre una zona: `onZoneChange(zona)`; `Esc` o soltar fuera cancela.
- **`App`:** `movePanelToZone(panelId, zone)` actualiza `layout.panels[panelId].zone` y ajusta el tamaño a los defaults de la zona destino (ancho para verticales, alto para inferiores) conservando apertura y pin. El render de cada zona lee el registro: los paneles se renderizan en la columna de su zona actual (Plan, izquierda, inferior y las tres medio ya son dinámicos por `zone`).
  - Nota de alcance: hoy cada columna renderiza paneles fijos; esta UC los hace **dirigidos por el registro** (`panelsByZone(zone)`), de modo que mover un panel lo reubica sin tocar su contenido.
- **Sin remontar:** el contenido se mantiene montado —React mueve el nodo en el árbol cuando cambia la zona, pero el estado es de `App`, no del panel—.
- Fuera de alcance (paso 23, UC-41b): reordenar pestañas entre zonas y presets de layout.

## Criterios de aceptación

- [x] Arrastrar el header de un panel abierto muestra el overlay de zonas con previa; soltar en una zona lo reubica ahí y persiste.
- [x] `Esc`/soltar fuera cancela sin cambios; la zona centro no recibe paneles.
- [x] El contenido conserva su estado al moverse (datos, selección, scroll lógico del store).
- [x] `npm test` y build en verde; textos nuevos desde `.resx` (501 claves); overlay verificado visualmente.
