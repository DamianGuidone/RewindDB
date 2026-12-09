# Plan UC-45 — Docking real estilo Visual Studio

- **Origen:** revisión del usuario tras instalar la PWA (2026-12-08): «no son los paneles resizables, si los colapso no los puedo arrastrar a otro sitio […] la idea es que cualquier panel pueda anclarse a cualquier punto como hace Visual Studio, que dibuja líneas (rectángulos) para indicar en qué espacio cae si lo soltamos, y si se agrega más de uno se presentan como tabs resizables siempre. Quiero que la interfaz sea cómoda en serio, no que lo parezca».
- **Decisión acompañante del usuario:** quedarse con la **PWA por ahora** y priorizar la comodidad de la interfaz; el empaquetado nativo **UC-44b (Tauri 2) se posterga hasta completar UC-45** — no se cancela, la decisión del gate UC-44a sigue vigente (ver `UC-44a-gate-nativo.md`). Orden acordado: primero que la GUI ande cómoda, después el escritorio nativo.
- **Issue:** [#116](https://github.com/DamianGuidone/RewindDB/issues/116)

## Diagnóstico honesto del estado actual (verificado en código)

Lo implementado en UC-38→43b es una **capa de slots fijos**, no un sistema de docking:

1. **El arrastre entre zonas no reubica físicamente el panel.** Los 6 contenedores (`plan`, `left`, `left-middle`, `right-middle`, `bottom`, `bottom-middle`) se renderizan siempre en la misma columna del DOM. `movePanelToZone` persiste la `zone` y cambia orientación/tamaño del estilo (ancho↔alto, handle invertido), pero el panel no cambia de lugar en pantalla. El overlay de 7 zonas «promete» una mudanza que no ocurre.
2. **La tira colapsada no es arrastrable.** Contraída, sólo tiene el botón expandir; no hay forma de arrastrarla a otra zona ni de sacarla flotando, ni siquiera cuando el panel está flotante (su tira queda fija en el rectángulo).
3. **No hay grupos de pestañas entre paneles sueltos ni splits.** Las pestañas movibles (UC-41b) existen sólo dentro de los dos contenedores-tabla (explorador e inferior). El Plan, el detalle, Preview/IA y la Consola no pueden apilarse como tabs junto a otro panel en la misma zona, y entre contenedores vecinos no hay splits proporcionales: cada uno tiene un ancho/alto fijo propio en una fila/columna rígida.
4. **Sin guías de inserción relativas.** El overlay actual son 7 rectángulos de zonas enteras; no hay destinos «borde izquierdo/derecho/superior/inferior/centro *de este grupo*» que partan el área existente, como en VS.

Conclusión: UC-38→43 construyó persistencia, resize, presets, pestañas lógicas y flotantes (todo eso se **reutiliza**), pero el modelo de layout es una foto fija animada. El arreglo correcto es **reemplazar el modelo de slots por un árbol de splits con grupos de pestañas**, no seguir parchando zonas.

## Modelo objetivo (VS Code / Visual Studio)

```
┌────────────┬──────────────────────────────┬───────────┐
│ [Archivos] │  [doc.sql ×] [otro.sql ×]    │ [Plan]    │
│ [Orígenes] │  Editor (centro)             │ [Histor.] │
│ [Conexión] │                              ├───────────┤
├────────────┤                              │ [Prueba]  │
│ [Snippets] │                              │           │
└────────────┴──────────────────────────────┴───────────┘
   ↕ split vertical libre (proporciones persistidas) ↕
```

- **Todo panel lógico es una pestaña** en un **grupo** (tab set): Archivos, Orígenes, Snippets, Conexión, Historial, Plan, Preview, IA, Ejecución, Consola y Detalle comparten registro y pueden vivir en cualquier grupo, apilados como tabs.
- **Árbol de splits**: cada grupo vecino se separa con un splitter arrastrable (mouse y teclado); los tamaños son proporciones persistidas del árbol, no anchos sueltos por panel.
- **Arrastres VS**: al arrastrar una pestaña (o el título de una flotante) aparecen **guías en rectángulo** sobre cada grupo — centro = tab junto a los existentes; bordes = parte el área creando un grupo nuevo — y sobre los bordes de la ventana (anclar a un lado completo). Al soltar, el árbol se reconfigura y persiste.
- **Tiras colapsadas arrastrables**: un grupo colapsado es una tira en el borde; se arrastra la pestaña desde la tira (al empezar el arrastre se expande) y la propia tira puede moverse de borde.
- **Flotantes de verdad**: cualquier pestaña se desancla (botón, menú contextual o arrastre fuera), flota con título/mover/redimensionar/z-order/foco, y vuelve arrastrándola a una guía. Doble clic en el título ancla (comportamiento actual, se conserva).
- **El editor** (documentos Monaco) es un grupo más del árbol (centro por defecto), sin pestaña de cierre que lo deje sin área central.
- El contenido no se remonta al moverse: el estado vive en `App`/stores (la extracción `tabSections` de UC-41b ya dejó los contenidos registrables por id).

## Fases propuestas (una UC por paso, spec previa, como siempre)

| UC | Alcance |
| --- | --- |
| **UC-45a** | **Spike y decisión de motor**: prototipar sobre una rama desechable las candidatas (abajo) contra criterios medibles — tabs entre grupos, splits persistidos, flotantes que entran/salen, resize de Monaco al partirse el área, teclado/a11y, bundle y licencia. Entregable: decisión registrada + qué se rescata del prototipo. |
| **UC-45b** | **Modelo v2**: árbol de layout versionado (`rewinddb.layout.v2`) + registro único de pestañas lógicas con sus contenidos; migración desde v1 (zonas→árbol inicial, presets→árboles, `floatingOrder`/rectángulos→flotantes). |
| **UC-45c** | **Render recursivo y splits**: el árbol pinta grupos con tabs y splitters (mouse/teclado, proporciones persistidas); barra de tareas/menú/atajos reapuntados al registro (toggle = abrir la pestaña en su grupo). |
| **UC-45d** | **Arrastres VS**: guías por borde/centro de grupo y de ventana al arrastrar pestañas, títulos y tiras colapsadas; inserción como tab o split nuevo; `Esc` cancela. |
| **UC-45e** | **Flotantes integrados**: desanclar/mover/redimensionar/z-order/doble-clic sobre el árbol; presets y restablecer sobre v2; pulido de foco/a11y, tests de teclado y captura comparada con VS. |

## Candidatas a motor (se evalúan en UC-45a, no se decide antes del spike)

| Candidato | Ideas a favor | Riesgos a medir |
| --- | --- | --- |
| **flexlayout-react** | Modelo completo VS-like (tab sets, splits relativos, flotantes, drag entre grupos, guardar/restaurar el modelo JSON); maduro y en uso en IDEs/dashboards | API de modelo verbosa; render de Monaco dentro de tabs; bundle |
| **dockview** | API moderna de React, splits y popout/flotantes sólidos, comunidad activa | Semántica de popout vs flotante interno; curva de estilo propio |
| **Árbol propio** | Control total, sin dependencia; reusa `DockPanel`/persistencia actuales | Es el trabajo grande: árbol + splitters + DnD con guías + flotantes + teclado bien hecho. Sólo si el spike muestra que las librerías pelean con Monaco/nuestro modelo |

Criterio rector del spike: **que el gesto “suelto acá y cae partido/tab” funcione de verdad**, no que el prototipo se vea lindo en una captura.

> **Decisión UC-45a (2026-12-08): flexlayout-react 0.11.2**, con evidencia de prototipos desechables (gestos de centro/borde/flotante reales por CDP, ~51 kB gzip, MIT). Detalle y puntaje en [`UC-45a-spike-docking.md`](use-cases/UC-45a-spike-docking.md).

## Riesgos y decisiones

- **Alcance honesto**: es la refactorización de GUI más grande desde la SPA (UC-03). Las fases 45b–e asumen que el spike elige bien; si el árbol propio ganara, UC-45c/d crecen y se replantean antes de codear.
- **Persistencia**: v2 con migración explícita desde v1 (nunca rompe el arranque: defaults seguros, como siempre). Los presets Secuencia/Escritura/Ejecución se traducen a árboles semilla.
- **Orden de prioridades** (decisión del usuario): primero la comodidad de la GUI (UC-45); el empaquetado nativo UC-44b/Tauri queda **postergado, no cancelado**, para después de UC-45. Mientras tanto la PWA sigue siendo el canal de distribución.
- **Sin regresiones funcionales**: el registro de pestañas reutiliza los contenidos ya extraídos (UC-41b); plan/preview/apply/rollback, journal y trials no cambian — cambia dónde vive visualmente cada panel.

## Después de UC-45: UC-46 sin cabecera

Pedido del usuario (2026-12-08), para ejecutar **cuando termine UC-45**: eliminar la fila de cabecera (`.topbar`) — la marca `RewindDB` va al principio de la fila del menú y las herramientas (paleta, manual, idioma, alto contraste) al final derecho de esa misma fila, ganando una fila de espacio útil. Detalle y aceptación en [`UC-46-sin-cabecera.md`](use-cases/UC-46-sin-cabecera.md), Issue #124.
