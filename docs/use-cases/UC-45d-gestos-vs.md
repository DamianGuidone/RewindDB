# UC-45d — Gestos finos VS: borders colapsables y re-dock por arrastre

- **ID:** UC-45d
- **Issue:** [#128](https://github.com/DamianGuidone/RewindDB/issues/128) · Plan `docs/PLAN_DOCKING_VS.md`
- **Rama:** `feat/uc45d-gestos-vs` (desde `main`; Etapa 56)
- **Estado:** Especificado antes del código · En progreso

## Objetivo

Cerrar los dos gestos que el spike UC-45a no llegó a probar por arrastre real (quedaron como criterio obligatorio): **G4** — llevar una pestaña al borde de la ventana la deja como tira colapsable y se puede volver a arrastrar desde la tira; y **G5b** — una ventana flotante se re-ancla arrastrando su header a las guías de un grupo. Flexlayout ya trae la mecánica; este paso la **configura bien** (edge indicators, botón flotar) y la **verifica gesto a gesto en el navegador**, ajustando lo que haga falta.

## Diseño detallado

- **Configuración del modelo** (`dockModel.ts`, global del árbol): `enableEdgeDock` + indicadores ya activos desde UC-45b; se suma `tabEnableFloatIcon` para que el header del tabset tenga botón de flotar visible (flotar sin depender del drag-out). Los borders usan el tipo por defecto (`split`: al seleccionar una pestaña del borde, el área se parte para mostrarla, estilo VS split en vez de overlay).
- **Soporte de modelo para borders**: `selectTabInModel` también selecciona pestañas que viven en un border (`border.selected = índice`, -1 = cerrado) para que `focusPanel` expanda la tira correcta en vez de ignorarla; `dockTabPresent`/`hiddenTabs` ya cuentan borders y flotantes (UC-45b). Cerrar una pestaña de border limpia el border vacío en la siguiente serialización del motor.
- **Verificación por gestos reales (CDP, navegador real)**, cada uno con captura y modelo `layout.v2` resultante:
  1. Arrastrar una pestaña (Historial) al borde izquierdo de la ventana y sostener → aparece la tira/border colapsable con esa pestaña; el modelo guarda `borders[0]` con la pestaña.
  2. Arrastrar la pestaña **desde la tira** al centro del grupo Editor → queda como tab ahí y el border desaparece.
  3. Flotar una pestaña (botón flotar del tabset o drag-out) → ventana interna arrastrable; arrastrar su header al centro de otro grupo → se re-ancla como tab y `subLayouts` queda vacío.
  4. `Esc` durante un arrastre cancela sin mover la pestaña.
- Si un gesto del motor no responde con la configuración inicial, se ajusta (indicadores, `borderEnableAutoHide`, tamaños) hasta que responda con mouse real; lo que no se logre por gesto queda registrado como limitación con su workaround por API.

## Criterios de aceptación

- [ ] G4: la pestaña arrastrada al borde queda en una tira colapsable visible y su modelo `borders` persiste tras recargar.
- [ ] G4b: arrastrar desde la tira a un grupo reubica la pestaña ahí (tab), no crea un split fantasma.
- [ ] G5/G5b: flotar por botón/gesto y re-anclar arrastrando el header flotante a un grupo (centro o borde), con `subLayouts` vacío al final.
- [ ] `Esc` cancela un arrastre en curso sin cambios en el modelo.
- [ ] `npm test` y build en verde; capturas de cada gesto en `uc45d-gestos/`.
