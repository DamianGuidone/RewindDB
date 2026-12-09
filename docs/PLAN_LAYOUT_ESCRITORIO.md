# Plan de layout de escritorio (UC-38 a UC-44)

- **Issue épico:** [#81](https://github.com/DamianGuidone/RewindDB/issues/81)
- **Origen:** pedido del usuario (2026-12-08) —primero el Plan a la derecha colapsable/redimensionable; luego paneles anclables estilo Visual Studio, flotantes/modales y auto-colapsables; barra de tareas superior personalizable con persistencia total; menú principal estilo app de escritorio; cierre como aplicación de escritorio nativa.
- **Estado:** en ejecución — **pasos 14–26 completos** (UC-38 a UC-44a). El gate UC-44a decidió Tauri 2 + PWA; tras revisar la PWA instalada, el usuario priorizó la comodidad de uso: el paso 27 (UC-44b) se **posterga hasta completar el docking real estilo VS** de [`PLAN_DOCKING_VS.md`](PLAN_DOCKING_VS.md) (UC-45) — la decisión Tauri sigue vigente, no se cancela; mientras tanto se usa la PWA

## Estado de ejecución (al 2026-12-08)

| Paso | UC | Estado |
| ---: | --- | --- |
| 14–19 | UC-38 a UC-40b | ✅ `DockPanel` + Plan a la derecha, barra de tareas (toggle y personalizable), migración de todos los paneles y las 7 zonas operativas |
| 20–21 | UC-42a/b | ✅ Menú principal de escritorio sobre la misma fuente `Command[]` que la paleta, con mnemónicos `Alt+letra`, checks en Ver y atajos visibles |
| 22–23 | UC-41a/b | ✅ Docking por arrastre entre zonas con overlay; pestañas reordenables/movibles entre grupos; presets de layout (Secuencia, Escritura, Ejecución) y restablecer |
| 24–25 | UC-43a/b | ✅ Paneles flotantes internos (desanclar, mover, redimensionar), foco/z-order persistido y re-anclar con doble clic |
| 26 | UC-44a | ✅ **Gate cerrado**: decisión del usuario **Tauri 2 + PWA** ([`UC-44a-gate-nativo.md`](use-cases/UC-44a-gate-nativo.md), Issue #107) |
| 27 | UC-44b | ⏸️ **Postergada** por decisión del usuario hasta completar UC-45 (docking VS); la decisión Tauri 2 + PWA del gate sigue vigente — ver [`PLAN_DOCKING_VS.md`](PLAN_DOCKING_VS.md) |

Cada paso se implementó como UC separada con spec previa, rama desde `main`, verificación (`npm test` 131/131 al cierre de UC-43b), docs vivas, PR y merge. El detalle por UC está en `docs/use-cases/UC-38*` a `UC-44a*`, `docs/CHANGELOG.md` y `TASKS.md`.

## Visión

Que el usuario acomode la interfaz a su gusto y que eso **persista**: qué paneles se ven, dónde están anclados, qué tamaño tienen y qué accesos directos muestra su barra superior. Todo panel hereda de un mismo componente (`DockPanel`) y lleva adentro su contenido; el layout completo se guarda en `localStorage` (versionado) y se restaura tal cual al volver —incluido al mostrar un panel que estaba oculto—.

## Siete zonas de anclaje

```text
┌────────────────────────────────────────────────────────────────────────┐
│ Barra de tareas personalizable  ·  Menú Archivo Editar Ver Ejecutar…   │
├──────────┬──────────────┬──────────────────────┬──────────────┬────────┤
│ Izquierda│ Izquierda-   │ Medio (editor)       │ Derecha-     │Derecha │
│          │ medio        │                      │ medio        │        │
├──────────┴──────────────┴──────────────────────┴──────────────┴────────┤
│ Abajo-medio                                                            │
├────────────────────────────────────────────────────────────────────────┤
│ Abajo                                                                  │
├────────────────────────────────────────────────────────────────────────┤
│ Barra de estado                                                        │
└────────────────────────────────────────────────────────────────────────┘
```

| Zona | Uso natural |
| --- | --- |
| Izquierda | Vista explorador (Archivos, Orígenes, Snippets, Conexión, Historial) |
| Izquierda-medio | Columna secundaria junto al explorador (detalles del script abierto) |
| Medio | Editor/documentos (su sitio actual) |
| Derecha-medio | Columna de trabajo junto al editor (p. ej. Preview/IA) |
| Derecha | **Plan (secuencia)** — superficie de trabajo principal derecha |
| Abajo-medio | Consola de pruebas con grillas |
| Abajo | Ejecución/resultados |

El reparto por defecto se ajusta en UC-38/39; las zonas son las siete pedidas.

## El componente común: `DockPanel`

Contrato único para todo panel (lo hereda cada panel con su contenido dentro):

- **Header:** ícono, título, acciones del panel, pin (fijar) / auto-colapso, colapsar, cerrar, desanclar (flotante, desde UC-43).
- **Estados:** abierto · colapsado a tira de íconos · auto-oculto (se asoma con hover/foco) · flotante.
- **Tamaño:** redimensionable por mouse y teclado (reutiliza `ResizeHandle`), doble clic para restaurar el tamaño por defecto.
- **Persistencia:** zona, tamaño, estado (abierto/colapsado/flotante), orden de pestañas y panel activo, en una clave versionada (`rewinddb.layout.v1`); al mostrar un panel oculto vuelve **exactamente** como estaba.
- **Accesibilidad:** foco que retorna al disparador, `aria-expanded`/`aria-pressed`, splitters operables por teclado, navegación por flechas en pestañas y menús.

Sobre ese componente, un **registro de paneles** declara por cada uno: `id`, título (clave i18n), ícono, zona por defecto, tamaño por defecto y su componente de contenido. Agregar un panel = registrarlo.

## Barra de tareas superior personalizable (arriba)

- Franja superior (debajo/no compite con el menú) con **accesos directos** a paneles y comandos: cada acceso muestra/oculta su panel (toggle).
- El usuario puede **agregar, quitar y reordenar** accesos (modo «personalizar» con drag o botones ↑/↓ accesibles); se ofrecen atajos a comandos frecuentes (Calcular plan, Ejecutar prueba, Manual…).
- **Persistencia total:** la lista de accesos y su orden se guardan; si un acceso está presente, su panel recuerda zona/tamaño/estado al reaparecer (vuelve como estaba, no reseteado).
- Botón «Restablecer barra» y presets de barra (mínima / trabajo / completa).

## Menú principal estilo escritorio

Barra de menú clásica sobre la barra de tareas (o integrada en ella): **Archivo** (abrir carpeta de scripts, guardar, guardar rollback, guardar como), **Editar** (formatear SQL, buscar en el editor), **Ver** (mostrar/ocultar cada panel, presets de layout, restablecer), **Ejecutar** (analizar impacto, ejecutar prueba, aplicar plan, rollback), **Herramientas** (paleta de comandos, idioma, alto contraste) y **Ayuda** (manual guiado, atajos, acerca de). Todos los ítems invocan los **mismos comandos** que ya existen en la paleta (`CommandPalette`) —una sola fuente de acciones— y son navegables por teclado (Alt+letra / flechas / Enter / Esc).

## Fases (una UC por paso, con spec previa)

| UC | Fase | Alcance | Tamaño |
| --- | --- | --- | --- |
| **UC-38** | Fundación `DockPanel` + Plan a la derecha | Componente genérico (header, colapsar a tira, pin/auto-ocultar básico, resize mouse+teclado, persistencia v1); migrar **Plan** a la zona derecha con el ancho por defecto cómodo. Resto de paneles queda como está. | Medio |
| **UC-39** | Barra de tareas personalizable | Franja superior con accesos a paneles/comandos (toggle mostrar/ocultar), modo personalizar (agregar/quitar/reordenar), persistencia de la barra y restauración exacta del panel al reaparecer; «Restablecer». | Medio |
| **UC-40** | Migración completa + 7 zonas | Archivos/Orígenes/Snippets/Conexión/Historial → izquierda (e izquierda-medio para detalles); Ejecución → abajo; Consola → abajo-medio; editor queda en medio. Todas las zonas operativas con el registro de paneles. | Medio |
| **UC-41** | Docking por arrastre | Arrastrar el header de un panel a cualquier zona con vista previa de inserción; reordenar pestañas entre zonas; presets de layout (Secuencia, Escritura, Ejecución) y «restablecer layout». | Grande |
| **UC-42** | Menú principal de escritorio | Menú Archivo/Editar/Ver/Ejecutar/Herramientas/Ayuda sobre la misma fuente de comandos que la paleta; accesos de teclado tipo app. | Medio |
| **UC-43** | Paneles flotantes (modal interno) | Desanclar cualquier panel como ventana interna: mover por el título, redimensionar, foco/z-order, volver a anclar con doble clic o botón. (No es ventana del SO todavía.) | Grande |
| **UC-44** | Aplicación de escritorio nativa | Empaquetar la app como escritorio (ventana propia, ícono, instalador, abrir `.sql` desde el explorador del SO, auto-actualización básica), reutilizando el núcleo web/API. Decisión de tecnología (Tauri/Electron/PWA instalable reforzada) con OK explícito del usuario en su propio gate. | Grande |

## Cola de ejecución calculada (14 pasos)

Aprobada por el usuario el 2026-12-08: «un paso, una interacción». Cada paso es una UC con spec previa, rama desde `main`, implementación, verificación, docs vivos, PR y merge. El gate de UC-44a detiene la cola hasta la decisión explícita.

| Paso | UC | Interacción |
| ---: | --- | --- |
| 14 | UC-38a | `DockPanel` base: header, colapsar a tira, pin/auto-ocultar básico, resize mouse+teclado, persistencia versionada (`rewinddb.layout.v1`) |
| 15 | UC-38b | Plan migrado a la zona **derecha**: ancho cómodo por defecto, redimensionable, colapsable/auto-ocultable |
| 16 | UC-39a | Barra de tareas superior con accesos-toggle a paneles y comandos frecuentes; restauración exacta al reaparecer |
| 17 | UC-39b | Personalizar la barra: agregar/quitar/reordenar accesos (persistido), presets mínima/trabajo/completa y «Restablecer barra» |
| 18 | UC-40a | Migración a zonas **izquierda** (Archivos, Orígenes, Snippets, Conexión, Historial) y **abajo** (Ejecución) con el registro de paneles |
| 19 | UC-40b | Zonas **medio** operativas: izquierda-medio y derecha-medio; Consola a abajo-medio; editor queda en medio |
| 20 | UC-42a | Menú principal de escritorio (Archivo, Editar, Ver, Ejecutar, Herramientas, Ayuda) invocando la misma fuente de comandos que la paleta |
| 21 | UC-42b | Atajos tipo app en el menú (Alt+letra, flechas, Enter/Esc) y sección Ver con toggles de paneles/presets |
| 22 | UC-41a | Docking por arrastre: mover el header de un panel a cualquier zona con vista previa de inserción (sin remontar contenido) |
| 23 | UC-41b | Reordenar pestañas entre zonas, presets de layout (Secuencia, Escritura, Ejecución) y «Restablecer layout» |
| 24 | UC-43a | Paneles flotantes internos: desanclar, mover por el título y redimensionar como ventana interna |
| 25 | UC-43b | Foco y z-order de flotantes, volver a anclar (botón y doble clic); el contenido conserva su estado |
| 26 | UC-44a | **Gate de decisión escritorio nativo** (Tauri / Electron / PWA reforzada): se detiene y se pide OK explícito |
| 27 | UC-44b | Empaquetado nativo según la decisión: ventana propia, ícono, instalador, abrir `.sql` desde el SO y actualización básica |

## Riesgos y decisiones

- **Riesgo principal (UC-41/43):** foco, z-order y perder estado al cambiar de zona. Mitigación: el contenido nunca se remonta (el estado vive en `App`/stores, el panel sólo cambia de slot) y cada fase entra con tests de teclado/foco.
- **Persistencia:** una única clave versionada; al cambiar el esquema se migra o se descarta con valores por defecto (nunca rompe el arranque).
- **Alcance honesto:** lo flotante de UC-43 es ventana *dentro* de la app (como un diálogo no modal); la ventana separada del sistema operativo llega recién en UC-44.
- **Orden recomendado:** UC-38 → UC-39 → UC-40 → UC-42 → UC-41 → UC-43 → UC-44. El menú (UC-42) puede adelantarse si se quiere sentir la app de escritorio antes que el docking completo.

## Cierre

Con UC-44 el producto pasa de «SPA servida por una API local» a **aplicación de escritorio instalable** con la misma interfaz, la misma API y el mismo layout persistido —la PWA actual queda como vía liviana y el escritorio como vía completa.
