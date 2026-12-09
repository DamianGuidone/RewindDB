# CHANGELOG / HISTORY — RewindDB v1

Documento maestro cronológico. Cada entrada enlaza caso de uso, issue, rama o commit cuando aplica.

## 2026-12-09 — Docs: la wiki enlazada desde GitHub Pages

- **Issue [#168](https://github.com/DamianGuidone/RewindDB/issues/168)** + rama `docs/wiki-en-pages`. Sólo `docs-site/index.html`.
- Pedido del usuario: agregar la wiki (publicada en UC-167 vía repo wiki de GitHub, 14 páginas en español) al GitHub Pages del repo. El sitio enlaza ahora la wiki desde **tres lugares**: primer ítem de la navegación lateral («Wiki completa»), badge del hero («Wiki en español →», con el conteo SPA actualizado a 150) y el pie junto al enlace al repositorio.
- Verificado sirviendo `docs-site/` en local (sidebar y hero visibles, 3 enlaces a `/wiki`). El deploy es automático al mergear a `main` (`pages.yml`).

## 2026-12-09 — UC-51: todos los endpoints documentados en Swagger (OpenAPI presentable)

- **Issue [#165](https://github.com/DamianGuidone/RewindDB/issues/165)** + rama `fix/swagger-documentacion`. Spec previa: `docs/use-cases/UC-51-swagger-documentacion.md`.
- Pedido del usuario: revisar cada método de la API y documentarlo porque en Swagger aparecían pelados. Diagnóstico medido sobre `/openapi/v1.json`: los 34 endpoints tenían nombre/tag/resumen, pero sin descripción de operación, sin respuestas 400/404, sin parámetros descritos, sin ejemplos de request, DTOs sin ninguna descripción de propiedades, tags sin texto e `info` sin licencia.
- `docs(api)`: **las 35 operaciones** con descripción completa (qué hace, efectos secundarios y notas de seguridad), `Produces<ProblemDetails>(400)` en 23 y `(404)` en 10 donde el handler los devuelve, parámetros de ruta/query descritos (11/11) y **ejemplos de request** reales en los 19 POST/PUT con body (SQLite `:memory:`, carpetas de ejemplo) para que «Try it out» arranque solo.
- `docs(api)`: descripciones de esquemas DTO por tipo/propiedad vía *schema transformer* (`OpenApiDocumentation.cs`: 52/53 tipos y 181/196 propiedades; el generador de Microsoft no lee comentarios XML ni `[Description]`, verificado empíricamente) y *operation transformer* central por `operationId` para ejemplos/parámetros (el `WithOpenApi` por endpoint está obsoleto en .NET 10 y no aplica). Documento con licencia **MIT License** y los 9 tags con su descripción.
- Sin cambios de comportamiento ni de contratos (no se regenera `schema.d.ts`). Verificado contra el JSON crudo (35/35 con descripción) y en la UI `/swagger` (operación expandida). `dotnet test` **92 passed** (+3 skipped de integración) y build **0 advertencias**.

## 2026-12-09 — UC-50: pantalla «Acerca de RewindDB» con copyright y licencia MIT

- **Issue [#163](https://github.com/DamianGuidone/RewindDB/issues/163)** + rama `feat/acerca-de`. Spec previa: `docs/use-cases/UC-50-acerca-de.md`.
- Consulta del usuario: la obligación de atribución de la MIT estaba sólo en el archivo `LICENSE` del repo, invisible desde la app. Ahora **Ayuda → Acerca de RewindDB** (y la paleta de comandos) abre un diálogo con la marca, el propósito de la app en una línea, `Copyright (c) 2026 Damián Guidone` y el resumen llano de la licencia MIT —permiso para usar/copiar/modificar/distribuir/vender, **incluyendo el aviso de copyright y el de permiso en todas las copias o porciones sustanciales**— con la aclaración «sin garantías».
- `feat(web)`: componente `AboutDialog` (patrón del manual integrado: backdrop, `Esc`, × con foco) + comando `about` en la fuente única menú/paleta; textos en `.resx` es/en (530 claves) y JSON regenerado. Conteos en `MANUAL_USUARIO.md` al día.
- Verificado en navegador real (menú Ayuda → diálogo con copyright/MIT visibles). `npm test` **150/150** (3 tests nuevos del diálogo + 1 de integración del menú).

## 2026-12-09 — UC-49: manual de usuario actualizado a UC-48 y capturas nuevas

- **Issue [#161](https://github.com/DamianGuidone/RewindDB/issues/161)** + rama `docs/manuales-uc48`. Documentación y capturas (más los textos del manual in-app en `.resx`).
- **Pedido del usuario:** actualizar el manual porque las capturas quedaron viejas, tras la simplificación de UC-48 y los fixes de scroll/tema claro.
- `docs(manual)`: `MANUAL_USUARIO.md` §6.1–6.3 y recetas al día —panel **Trabajo** con *Cargar archivos* (carpeta de rollbacks opcional colapsada, sin columnas Origen/Seleccionado), **Conexión** como panel de sólo selección con las pruebas rápidas y la gestión en el diálogo **Gestionar conexiones…**—, tema claro «papel suave» en §6.2 y conteos corregidos (524 claves, 146 tests).
- `docs(manual)`: `GUI_MANUAL.md` §1 (diagrama y barra de actividad con *Trabajo*), §5 reescrita como «Panel *Trabajo* — la lista de archivos en curso» y §6 reescrita como «Panel *Conexión* (sólo selección) y diálogo *Gestionar conexiones*», con la captura nueva del diálogo embebida.
- `docs(manual)`: **set de capturas recapturado** desde la app real (1376×808, fixture demo): `manual-gui` (ventana por defecto con la guía de estado vacío de Trabajo), `manual-files`, `manual-flow` (Trabajo con 6 archivos), `manual-connections` (**nueva**: diálogo de gestión), `manual-first` (consola de pruebas con su grilla) y `manual-float` (Ejecución como ventana flotante), con espejos en `docs-site/img/` y `src/RewindDB.Web/public/manual/`.
- `fix(i18n)`: textos del manual in-app al día (`ManualFlowSteps1`, `ManualFlowCaption`, `ManualUndoTip`, `ManualGuiSteps1`, `ManualFirstText` en es/en) y JSON regenerado (524 claves). `npm test` **146/146**.

## 2026-12-09 — Fix: tema claro suave, legible sin encandilar

- **Issue [#157](https://github.com/DamianGuidone/RewindDB/issues/157)** + rama `fix/tema-claro-suave`.
- Reporte del usuario: el modo claro debía ser claro pero sin dejar ciego al usuario. Diagnóstico: superficies/controles/elevados en blanco puro (`#ffffff`, luminancia 1.0) y Monaco con el tema `vs` (fondo blanco) en el área más grande de la pantalla, con texto casi negro (`#17202e`, contraste ~16.4:1).
- `fix(web)`: paleta papel suave en `:root[data-theme='light']` —fondo `#e9edf1`, superficies `#f4f6f8/#e9eef3`, texto `#33404f` (contraste ~9.7:1, sigue AAA), muted `#55677c` (~5.4:1) y acento `#2b5fc7` (~5.4:1); overrides claros para la barra de actividad y la de estado, que traían fondos oscuros fijos `rgba(15,22,34,…)` de la sección de pulido oscuro—.
- `fix(web)`: tema Monaco propio **`rewinddb-light`** (definido en `monacoSetup.ts`, heredado de `vs` con fondo `#F4F6F8`, línea actual, selección y gutter suaves) y mapeo centralizado `monacoThemeFor(theme)` en `I18nProvider` (el claro ya no usa nunca el `vs` blanco); guarda en `I18nProvider.test`.
- Verificado en navegador real: variables y fondo del editor (`rgb(244,246,248)`) ya no son blancos puros, captura del tema claro completo. `npm test` **146/146**.

## 2026-12-09 — Fix: la GUI llena el viewport sin scroll vertical de página

- **Issue [#155](https://github.com/DamianGuidone/RewindDB/issues/155)** + rama `fix/sin-scroll-vertical`. Sólo CSS (`styles.css`).
- Reporte del usuario: la interfaz debía mostrarse en toda la pantalla (maximizado) sin barras de scroll a nivel vertical. Medición por CDP a 900/700/550/450px de alto: el documento desbordaba **25px constantes** (`scrollHeight = innerHeight + 25`) en todos los altos.
- Causa raíz: el `span.tooltip` del botón de estado de la barra inferior se posicionaba **debajo** de la barra (`top: calc(100% + 6px)`), fuera del viewport; aun oculto (opacity/visibility), expandía el área scrollable del documento y generaba la barra de scroll de página.
- Corrección en tres capas: (1) el tooltip de `.status-bar` ahora abre **hacia arriba** (`bottom: calc(100% + 6px)`), separado del de `.preferences`; (2) cadena de altura cerrada —`html, body, #root { height: 100% }` y `body { overflow: hidden }`—; (3) `.ide` con `height: 100dvh` y `overflow: hidden`. El scroll queda sólo dentro de los paneles con contenido excedente.
- Verificado en navegador real (perfil fresco, SW bypassed): `scrollHeight == clientHeight == innerHeight` y `scrollY` inamovible en 900/700/550/450px, tooltip dentro del viewport, captura a 550px sin scroll de página. `npm test` **145/145**. Nota: con un perfil ya cacheado, el service worker puede seguir sirviendo el CSS anterior hasta la próxima navegación network-first.

## 2026-12-08 — GitHub: épicas, milestones y Project Roadmap organizados

- **Issue [#153](https://github.com/DamianGuidone/RewindDB/issues/153)** + rama `docs/github-estructura` (la organización en GitHub se aplicó vía API; este PR sólo la documenta).
- **Milestones**: se reutilizaron/renombraron los existentes y se crearon tres nuevos — quedan **cerrados** `v0.1.0 - Publicacion` (21), `v0.2.0 - GUI completa (UC-17 a UC-34)` (20), `Layout de escritorio (UC-35 a UC-44)` (19), `Docking VS y pulido (UC-45 a UC-47)` (16) y el histórico `Backlog` (vacío, reclasificado); único abierto: `Escritorio nativo - Tauri (UC-44b, postergado)` (3).
- **Épicas**: issues-épica #148 (Fundación), #149 (Completitud GUI), #150 (Publicación), #81 (Layout), #116 renombrada (Docking VS) y #151 (Nativo, abierta) con sus UCs enlazadas como **sub-issues** (72 en total; #114 quedó bajo Publicación por limitación de la API de baja de sub-issues, con milestone y etiqueta de Layout ya corregidos); labels `epic: …` por épica aplicados a las 79 issues. Se creó además la issue futura **#152 (UC-44b)** y se cerró el tracker histórico #83.
- **Project**: [RewindDB - Roadmap](https://github.com/users/DamianGuidone/projects/9) (público) con las 79 issues como ítems y `Status` cargado (Done/In Progress/Todo). Estructura documentada en `docs/GITHUB_SETUP.md` §4/§6.

## 2026-12-08 — Docs: manual de usuario actualizado a UC-45/46/47 y fixes

- **Issue [#146](https://github.com/DamianGuidone/RewindDB/issues/146)** + rama `docs/manual-usuario-actualizacion`. Sólo documentación.
- `docs(manual)`: `MANUAL_USUARIO.md` reescrita en lo que cambió —§6 pasa del modelo de zonas/overlay a **árbol de grupos de pestañas** (drag centro/borde, splits, borders por menú contextual, flotantes con doble clic para anclar, editor compacto a todo el alto), atajos sin el viejo `Alt+←/→` (con `Ctrl+Supr` para cerrar pestaña enfocada), persistencia v2 + theme en §3/§16, temas Oscuro/Claro/Alto contraste en §13 (520 claves) y conteo SPA en §15 (**145**).
- `docs(manual)`: consistencia en `GUI_MANUAL.md` (§1.2 al árbol real con borders/flotantes por menú contextual y doble clic, ubicaciones de Plan/Ejecución/Consola como pestañas).

## 2026-12-08 — Docs: README actualizado tras UC-45/46/47 y fixes

- **Issue [#144](https://github.com/DamianGuidone/RewindDB/issues/144)** + rama `docs/readme-actualizacion`. Sólo documentación/capturas.
- `docs(readme)`: funcionalidad GUI al día (docking VS real con árbol de splits, borders, flotantes con doble clic, tres temas y fila única sin cabecera), **capturas nuevas** de la ventana actual y del flotante (`docs/manual/` + espejo en `docs-site/img/`) y conteo de la SPA corregido (**145**).

## 2026-12-08 — Fix: checkboxes de «Opciones de apply» alineados con su texto

- **Issue [#142](https://github.com/DamianGuidone/RewindDB/issues/142)** + rama `fix/alineacion-checkboxes`. Sólo CSS/markup.
- Reporte del usuario con captura: los checkboxes quedaban desfasados de la línea del texto. Causa: las etiquetas del `fieldset.stack` heredaban el `display:grid` de campos label-arriba/input-abajo y el input checkbox global arrastraba padding/borde del estilo de inputs de texto.
- Corrección: las cuatro filas usan la clase `check` (flex centrado, gana por especificidad dentro del fieldset) y reset global de checkbox/radio (`1rem`, sin padding/margen, `accent-color` del tema). Verificado en dev (5173) por captura (`uc-checks-alineados/`); tests de ejecución verdes.

## 2026-12-09 — UC-47: theme claro (Oscuro / Claro / Alto contraste)

- **UC-47** (`docs/use-cases/UC-47-tema-claro.md`) + Issue [#140](https://github.com/DamianGuidone/RewindDB/issues/140) + rama `feat/tema-claro`.
- `feat(web)`: **theme claro** como tercera opción de apariencia —el provider pasa a `theme: dark|light|high` con persistencia `rewinddb.theme` y migración transparente desde la preferencia previa de alto contraste (`highContrast` queda derivado)—; paleta clara completa en CSS (chrome, árbol flexlayout y panel de conexión se aclaran vía variables) y Monaco según theme (`vs-dark`/`vs`/`hc-black`). El select **Tema** del cluster reemplaza al checkbox de alto contraste; el comando de paleta cicla los tres temas.
- `test`: migración legacy y persistencia del claro en `I18nProvider.test`; `npm test` **145/145**, 520 claves `.resx`, captura del claro verificada en navegador (`uc47-tema/claro.png`).

## 2026-12-08 — Fix: espaciado del editor compacto (el código protagonista)

- **Issue [#138](https://github.com/DamianGuidone/RewindDB/issues/138)** + rama `fix/espaciado-editor`. Sólo CSS/Monaco.
- Reporte del usuario con captura: entre tabs de documento, dos filas de botones, preferencias, ruta y radios de vista se comía el alto útil y Monaco quedaba con pocas líneas visibles.
- `fix(web)`: Monaco pasa de altura fija 420px a **`height: 100%`** del shell flex (`automaticLayout` ya estaba activo; el wrap flexa al resto disponible, mín. 120px) y el chrome del editor se compacta: toolbar de acciones en **una sola fila** con scroll horizontal, paddings/gaps reducidos en `.editor-view`/`.editor-shell`/tabs, ruta del archivo como línea meta de una línea con ellipsis (`.editor-path`) y notas sin márgenes extra. Verificado por captura (`uc-espaciado-editor/`) y suite completa (**144/144**).

## 2026-12-08 — Fix: el contenido ya no se borra al alternar pestañas + cluster Idioma prolijo

- **Issue [#136](https://github.com/DamianGuidone/RewindDB/issues/136)** + rama `fix/contenido-paneles-bug`.
- `fix(layout)`: abrir/cerrar/seleccionar pestañas ahora despacha **acciones sobre la misma instancia de `Model`** (`Actions.selectTab/addNode/deleteTab`) en vez de reconstruirla con `Model.fromJson` en cada toggle — la reconstrucción reseteaba el estado medido de flexlayout y los contenidos quedaban en blanco hasta cerrar/reabrir cada panel—. El rebuild completo queda sólo para presets/reset y para recrear un tabset inexistente.
- `fix(web)`: el cluster de la derecha del menú (Idioma/contraste) va en una sola línea: etiqueta inline, select compacto con fondo/borde de la casa y checkbox alineada.
- Verificado en dev (5173) y suite completa: contenidos íntegros tras toggles, drags, splitter, flotar/anclar y resize (`npm test` 144/144).

## 2026-12-08 — Fix: colores del árbol armonizados con la paleta de la app

- **Issue [#134](https://github.com/DamianGuidone/RewindDB/issues/134)** + rama `fix/tema-flexlayout`. Sólo CSS.
- Reporte del usuario con captura: el área flexlayout quedaba **negro puro** contra el azul-gris de la app (splitters invisibles, tabs apagadas). Ahora las custom props públicas de flexlayout (`--flexlayout-color-*`) se remapean a la paleta de la app (`--surface`, `--surface-2`, `--border`, `--accent`, `--muted`, `--text`) en `.dock-area`, con overrides puntuales: fondo de tabsets/tabs en superficie, tab seleccionada con subrayado de acento y texto pleno, splitters con borde visible (hover en acento, handles visibles), bordes/border-buttons y ventanas flotantes con borde y sombra de la casa. Verificado por captura (`uc-tema-flexlayout/armonizado.png`); `npm test` 144/144.

## 2026-12-08 — UC-46: sin cabecera (marca al menú y herramientas a la derecha)

- **UC-46** (`docs/use-cases/UC-46-sin-cabecera.md`) + Issues [#124](https://github.com/DamianGuidone/RewindDB/issues/124) (registro) / [#132](https://github.com/DamianGuidone/RewindDB/issues/132) (implementación) + rama `feat/uc46-sin-cabecera`.
- `feat(web)`: **eliminada la fila de cabecera** —`MenuBar` suma los slots `brand` (la marca `RewindDB` como `h1` abre la fila del menú) y `rightSlot` (paleta, manual, idioma y alto contraste al final derecho, tal cual)—; una fila más de espacio útil para el árbol, sin cambios de comportamiento ni de etiquetas accesibles.
- `docs`: manuales al día (`GUI_MANUAL` §1/§2 y `MANUAL_USUARIO` §6.1) y captura verificada en `uc46-cabecera/`. `npm test` **144/144**.

## 2026-12-08 — UC-45e: flotantes integrados, presets sobre v2 y focos visibles

- **UC-45e** (`docs/use-cases/UC-45e-flotantes-integrados.md`) + Issue [#130](https://github.com/DamianGuidone/RewindDB/issues/130) + rama `feat/uc45e-flotantes-integrados`. **Con esto UC-45 queda completa.**
- `feat(layout)`: **anclar flotantes como en VS** —doble clic en el header de la ventana flotante y ítem «Anclar panel» primero en su menú contextual (`withDockTabDocked`), flotantes constreñidos al área (`constrainFloatPanels`) y poda de sublayouts vacíos al serializar—; presets/restablecer sobre v2 verificados (árboles sin flotantes/borders residuales).
- `a11y`: outlines `:focus-visible` en tabs/splitters/botones del árbol, foco inicial en el menú contextual y retorno de foco a la pestaña seleccionada al cerrar desde el menú.
- `test`: ops de anclado/presets en `dockModel` y menú de `DockView` con Layout falso; `npm test` **143/143**. Verificado en navegador real: flotar Ejecución → doble clic en el drag-handle → re-anclada sin residuo (capturas en `uc45e-flotantes/`).

## 2026-12-08 — UC-45d: gestos finos VS (borders por menú, tira arrastrable y re-dock de flotante)

- **UC-45d** (`docs/use-cases/UC-45d-gestos-vs.md`) + Issue [#128](https://github.com/DamianGuidone/RewindDB/issues/128) + rama `feat/uc45d-gestos-vs`.
- `feat(layout)`: **gestos finos verificados por CDP** —el drop al borde del motor crea splits (no borders) en flexlayout 0.11, así que el border colapsable se crea por **menú contextual de pestaña** («Mover al borde…» con la op pura `withDockTabToBorder`); desde la tira, el arrastre nativo reubica la pestaña en el grupo destino ✅—; flotante por botón/menú con **re-anclado por arrastre** del drag-handle ✅ (`subLayouts` vacío al volver). Botón flotar visible (`tabEnableFloatIcon`) y poda de borders vacíos al serializar.
- `docs`: limitación registrada —flexlayout 0.11 **no cancela drags con `Esc`** (workaround: soltar sobre el origen)— y capturas de menú/border/re-dock en `uc45d-gestos/`.
- `test`: ops de borde en `dockModel` (mover/presente/cerrar/poda); `npm test` **140/140**, build OK, 517 claves `.resx`.

## 2026-12-08 — UC-45c: la app pinta el árbol v2 (grupos de pestañas y splits reales)

- **UC-45c** (`docs/use-cases/UC-45c-render-arbol.md`) + Issue [#126](https://github.com/DamianGuidone/RewindDB/issues/126) + rama `feat/uc45c-render-arbol`.
- `feat(layout)`: **fuera los contenedores fijos** —el área principal es ahora un `FlexLayout` (componente `DockView`) donde cada pestaña del registro se fabrica con su contenido actual, los splits se arrastran y todo gesto persiste en `rewinddb.layout.v2`—; fuera también el overlay de zonas UC-41a y el arrastre propio de pestañas UC-41b (los gestos los trae el motor). Barra de tareas, menú Ver (con comandos nuevos **Detalle** e **IA**), barra de actividad y `focusPanel`/`togglePanel` operan sobre el árbol (`withDockTabOpened/Closed`); presets y restablecer construyen modelos v2.
- `test`: los tests de layout se reescribieron a v2 (toggle de pestañas, checks de Ver, recreación de tabsets, presets/reset) y se sumó un doble mínimo de `Layout` para jsdom (sin geometría no pinta contenidos; Modelo y contenidos reales). `npm test` **137/137**, build OK. Verificación en navegador real: arrastrar la pestaña Plan al centro del grupo Editor la apila como tab y persiste (capturas en `uc45c-render/`).

## 2026-12-08 — UC-46 registrada: sin cabecera después de UC-45

- **Issue [#124](https://github.com/DamianGuidone/RewindDB/issues/124)** + rama `docs/uc46-cabecera`. Sólo documentación.
- Pedido del usuario: «cuando termines esto [UC-45], quitemos esa cabecera: el nombre del programa lo podemos dejar al principio del Menú, y las herramientas pueden ir al final del menú del lado derecho». Queda especificada en `docs/use-cases/UC-46-sin-cabecera.md` (eliminar `.topbar`; marca al principio del menú; paleta/manual/idioma/alto contraste al final derecho de esa fila) y anotada tras UC-45e en `PLAN_DOCKING_VS.md`, `TASKS.md` (Etapa 56), `AGENT.md` y `MIDDLE.md`. Sin código hasta cerrar UC-45.

## 2026-12-08 — UC-45b: modelo de layout v2 (árbol flexlayout) con migración desde v1

- **UC-45b** (`docs/use-cases/UC-45b-modelo-v2.md`) + Issue [#122](https://github.com/DamianGuidone/RewindDB/issues/122) + rama `feat/uc45b-modelo-v2`.
- `feat(layout)`: **modelo v2 puro** —`dockModel.ts` con el registro `DOCK_TABS` (12 pestañas lógicas) y `layoutV1ToDockV2`: zonas v1→tabsets con pesos, columna central (editor + inferiores), pestañas UC-41b en su grupo/orden, cerrados→`hiddenTabs`, flotantes→`subLayouts` float con rectángulo—; persistencia `rewinddb.layout.v2` con migración automática y defaults seguros; presets v1 convertibles a v2 por la misma vía.
- `deps`: **flexlayout-react@0.11.2** fijado (en este paso sólo se importan tipos: cero costo de bundle hasta el render de UC-45c).
- `test`: 9 tests nuevos del modelo (estructura de 7 zonas, cerrados, grupo movido, flotante, presets, migración con persistencia y roundtrip); `npm test` **140/140**, build OK. La app no cambia visualmente todavía.

## 2026-12-08 — UC-45a: spike de docking cerrado — motor elegido flexlayout-react

- **UC-45a** (`docs/use-cases/UC-45a-spike-docking.md`) + Issue [#120](https://github.com/DamianGuidone/RewindDB/issues/120) + rama `feat/uc45a-spike-docking`.
- `docs(spike)`: prototipos **desechables** de flexlayout-react y dockview conducidos por CDP con los gestos del usuario (soltar en centro/borde, flotante, Monaco real adentro, contador de estado como testigo). flexlayout pasó centro→tab, borde→split (2→3 tabsets) y flotante interno conservando el estado (2 tras cada movimiento); dockview pasó centro/borde pero **sin tiras de borde colapsables** (G4) y con el doble de bundle (~103 vs ~51 kB gzip, ambos MIT). El re-dock por arrastre y el gesto de border quedan como verificación obligatoria de UC-45d en ambos casos.
- **Decisión: flexlayout-react 0.11.2** para UC-45b→e (su modelo JSON es la base del layout v2). El código del spike y las dependencias **no se mergean**: app intacta (`npm test` 131/131, bundle limpio regenerado). Evidencia: capturas en `docs/use-cases/uc45a-spike/`.

## 2026-12-08 — Corrección: Tauri postergado (no cancelado) tras UC-45

- **Issue [#118](https://github.com/DamianGuidone/RewindDB/issues/118)** + rama `docs/tauri-postergado`. Sólo documentación.
- Aclaración del usuario sobre la entrada anterior: «lo de Tauri no lo canceles, sólo lo postergamos». **UC-44b queda postergada hasta completar UC-45**; la decisión del gate UC-44a (**Tauri 2 + PWA**) sigue vigente y se ejecuta después de que la GUI sea cómoda. Mientras tanto, PWA. Registrado en la spec UC-44a, `PLAN_DOCKING_VS.md`, `PLAN_LAYOUT_ESCRITORIO.md`, `TASKS.md` (Etapas 52–53), `AGENT.md`, `MIDDLE.md` y el sitio. La dirección UC-45 quedó aprobada por el usuario.

## 2026-12-08 — Plan UC-45: docking real estilo Visual Studio (y PWA se queda)

- **Issue [#116](https://github.com/DamianGuidone/RewindDB/issues/116)** + rama `docs/plan-docking-vs`. Sólo documentación.
- `docs(plan)`: diagnóstico verificado del docking actual —el arrastre entre zonas persiste la `zone` pero el panel sigue en su columna DOM fija; la tira colapsada no es arrastrable (ni la flotante); no hay grupos de pestañas entre paneles sueltos ni splits proporcionales; las guías son zonas enteras, no bordes/centro por grupo— y modelo objetivo VS: árbol de splits con grupos de pestañas, guías en rectángulo por borde/centro, tiras arrastrables y flotantes que entran/salen arrastrando. Fases **UC-45a** (spike de motor: flexlayout-react vs dockview vs árbol propio) → **45e** (flotantes integrados), con migración de persistencia v1→v2.
- `docs(gate)`: tras revisar la PWA instalada, el usuario decidió **quedarse con la PWA**: **UC-44b (Tauri) cancelada** (spec UC-44a, `PLAN_LAYOUT_ESCRITORIO.md`, `TASKS.md`, `AGENT.md` y `MIDDLE.md` actualizados).

## 2026-12-08 — Docs: auditoría completa del manual de usuario

- **Issue [#114](https://github.com/DamianGuidone/RewindDB/issues/114)** + rama `docs/manual-usuario-completo`. Sólo documentación.
- `docs(manual)`: auditoría de `MANUAL_USUARIO.md` contra el código real (CLI `help`/`providers` ejecutados y rutas de `ApiEndpoints.cs` relevadas): instalación desde el `.nupkg` del Release (nuget.org en preparación, antes figuraba como disponible), default de `AllowedRoots` corregido a las unidades locales (UC-36), `localStorage` con el layout v1 completo, orden de plan reordenable en la GUI, opciones `--login-timeout`/`--query-timeout`, terminadores `DELIMITER` y DDL de Firebird según `rewind providers`, **7 endpoints agregados** (browse, connections de orígenes, CRUD de perfiles/proyectos), 512 claves `.resx`, conteos verificados (**92 tests .NET + 131 SPA**), troubleshooting del layout (panel «desaparecido», persistencia) y referencias al plan de layout y al gate UC-44a.

## 2026-12-08 — Docs: README y GitHub Pages actualizados tras la cola de layout

- **Issue [#112](https://github.com/DamianGuidone/RewindDB/issues/112)** + rama `docs/readme-pages-actualizacion`. Sólo documentación/sitio, sin cambios de código.
- `docs(readme)`: conteo al día (92 tests .NET + 131 de la SPA, verificado con `dotnet test`), última release publicada (**v0.2.0**) enlazada correctamente y **captura nueva** de la ventana actual (barra de tareas, menú y 7 zonas) más una de ventana flotante en `docs/manual/`.
- `docs(site)`: `docs-site` con la captura principal nueva y una figura flotante en la galería de *Interfaz*, textos del layout acomodable (zonas, pestañas, presets, flotantes con z-order), §16 Idioma y temas corregida (fuera la referencia a Avalonia/`ThemeService`), conteos de tests al día y *Estado y roadmap* con la cola UC-38→UC-43 completa, el gate UC-44a cerrado (**Tauri 2 + PWA**) y UC-44b como pendiente. Sitio verificado renderizado en local.

## 2026-12-08 — Docs: manuales actualizados tras la cola de layout (UC-38 → UC-44a)

- **Issue [#110](https://github.com/DamianGuidone/RewindDB/issues/110)** + rama `docs/actualizar-manuales-layout`. Sólo documentación, sin cambios de código.
- `docs(manual)`: `MANUAL_USUARIO.md` §6 reescrita al layout vigente (tabla de las 7 zonas, nueva sección «Personalizar el layout»: arrastre entre zonas, pestañas reordenables/movibles, presets y restablecer, ventanas flotantes con z-order y doble clic; atajos con `Alt+letra`/`Alt+flechas`).
- `docs(manual)`: `GUI_MANUAL.md` con el diagrama de ventana actual, secciones 1.2 (zonas/pestañas/flotantes) y 1.4 (barra de tareas y menú principal) nuevas, Plan corregido a la zona derecha, ubicaciones de Ejecución/Consola/Historial y paleta/atajos al día.
- `docs(plan)`: `PLAN_LAYOUT_ESCRITORIO.md` con el estado real (pasos 14–26 completos, gate UC-44a cerrado con decisión Tauri 2 + PWA, UC-44b pendiente); `README.md` (GUI de escritorio acomodable + PWA) y fechas de `AGENT.md`/`MIDDLE.md` al 2026-12-08.

## 2026-12-08 — UC-44a: Gate de decisión de empaquetado nativo (paso 26, cerrado: Tauri 2 + PWA)

- **UC-44a** (`docs/use-cases/UC-44a-gate-nativo.md`) + Issue [#107](https://github.com/DamianGuidone/RewindDB/issues/107) + rama `feat/gate-44a-decision`. **Sin código de empaquetado.**
- `docs(gate)`: comparativa **Tauri 2 vs Electron vs PWA reforzada** contra el contexto real (API .NET como sidecar por RID, SPA servida por la propia API para conservar origen y layout en `localStorage`, instalador, abrir `.sql` desde el Explorador, auto-update, toolchain de CI). Recomendación: **Tauri 2** + PWA permanente; Electron reconfirmado como descartado por peso (antecedente UC-29).
- El usuario decidió explícitamente **Tauri 2 + PWA** (registrado en la spec y en la issue #107): el gate se cierra y UC-44b (paso 27) queda desbloqueada para su propio paso con spec previa.

## 2026-12-08 — UC-43b: Foco/z-order de flotantes y doble clic para anclar (paso 25)

- **UC-43b** (`docs/use-cases/UC-43b-foco-zorder.md`) + Issue [#105](https://github.com/DamianGuidone/RewindDB/issues/105) + rama `feat/flotantes-foco-zorder`.
- `feat(layout)`: **foco y z-order de flotantes** —`floatingOrder` persistido en el layout v1: tocar o enfocar una ventana interna la trae al frente (z-index 35 + orden, marca `.dock-floating-active` con borde/encabezado de acento) y el orden sobrevive recargas—; desanclar trae al frente y anclar quita del orden.
- `feat(web)`: **re-anclar con doble clic** en el título de la ventana flotante, además del botón del header (pista `DockRedockHint`); como el elemento no cambia de montaje, el foco interno y el contenido se conservan.
- `test`: estado puro (sanitizado, traer-al-frente no-op, preset vacía), componente (z-index/marca, foco y puntero al frente, doble clic ancla) y App con dos flotantes (orden persistido y anclado por doble clic); `npm test` **131/131**, build OK, 512 claves `.resx`, z-order verificado visualmente vía CDP.

## 2026-12-08 — UC-43a: Paneles flotantes internos (paso 24)

- **UC-43a** (`docs/use-cases/UC-43a-paneles-flotantes.md`) + Issue [#103](https://github.com/DamianGuidone/RewindDB/issues/103) + rama `feat/paneles-flotantes`.
- `feat(layout)`: **paneles flotantes** —cualquier `DockPanel` abierto se desancla con el botón del header (íconos `float`/`dock`) como ventana interna sobre la app: se **mueve** arrastrando el título y se **redimensiona** desde la esquina inferior derecha—; el rectángulo (`x`, `y`, ancho, alto) persiste en `rewinddb.layout.v1` (`DockPanelState.floating`, validado al parsear) y al anclar el panel vuelve a su zona/tamaño dockeado **sin remontar contenido**. Los presets anclan todo.
- `test`: estado puro (rectángulo válido/inválido, preset ancla), componente (desanclar/anclar, mover y redimensionar con MouseEvent reales porque jsdom no traslada `clientX` en `fireEvent.pointer*` sobre `window`) y cableado en App (Plan flotante persistido); `npm test` **125/125**, build OK, 511 claves `.resx`, flotante verificado visualmente vía CDP.

## 2026-12-08 — UC-41b: Presets de layout y pestañas entre zonas (paso 23)

- **UC-41b** (`docs/use-cases/UC-41b-presets-pestanas.md`) + Issue [#101](https://github.com/DamianGuidone/RewindDB/issues/101) + rama `feat/layout-presets-pestanas`.
- `feat(layout)`: el layout v1 suma **`tabOrder` y `tabGroup`** para las pestañas lógicas (Archivos, Orígenes, Snippets, Conexión, Historial, Ejecución): reordenables por **drag por puntero** o **Alt+←/→**, y movibles entre el grupo explorador y el inferior con el botón **↗** de cada pestaña + overlay de zonas en modo pestaña (`disabledZones`); un grupo nunca queda vacío. Defaults seguros ante layouts anteriores sin los campos.
- `feat(web)`: **presets de layout** Secuencia / Escritura / Ejecución y **Restablecer layout** (con confirmación) como comandos de la fuente única `Command[]` —menú Ver y paleta—; los presets fijan los 6 paneles, devuelven las pestañas a defaults y conservan la barra de tareas.
- `test`: estado puro (grupo/orden/presets/defaults), preset y reset desde el menú, Alt+flecha, drag de pestaña, mover de grupo con overlay y Esc; `npm test` **118/118**, build OK, 509 claves `.resx`, menú Ver verificado visualmente vía CDP.

## 2026-12-08 — UC-41a: Docking por arrastre entre zonas (paso 22)

- **UC-41a** (`docs/use-cases/UC-41a-dock-drag-zonas.md`) + Issue [#99](https://github.com/DamianGuidone/RewindDB/issues/99) + rama `feat/dock-drag-zonas`.
- `feat(layout)`: **arrastre del header** de cualquier `DockPanel` abierto por puntero (umbral de 4px, título con `cursor: grab` y tooltip `DockDragHint`). Durante el arrastre, `DockDropOverlay` muestra las **7 zonas** sobre el área de trabajo: la zona bajo el puntero se resalta, la de origen se marca y `center` (editor) queda deshabilitada.
- `feat(web)`: al soltar, `movePanelToZone` escribe la nueva zona en `rewinddb.layout.v1` con el tamaño por defecto de destino (ancho para zonas verticales, alto para inferiores) conservando panel abierto; el contenido **no se remonta** (su estado vive en `App`). `Esc` o soltar fuera cancela sin cambios.
- `test`: arrastre real del Plan hasta `left` con persistencia del layout y overlay con 7 botones (centro deshabilitada); `npm test` **108/108**, build OK, 501 claves `.resx`, overlay verificado visualmente vía CDP.

## 2026-12-08 — UC-42b: Atajos y checks del menú (paso 21)

- **UC-42b** (`docs/use-cases/UC-42b-atajos-menu.md`) + Issue [#97](https://github.com/DamianGuidone/RewindDB/issues/97) + rama `feat/menu-atajos`.
- `feat(menu)`: **mnemónicos `Alt+letra`** únicos por menú (Archivo A · Editar E · Ver V · Ejecutar X · Herramientas H · Ayuda Y) y por ítem dentro de cada menú, con la letra **subrayada** visible; `Alt+letra` con un menú abierto ejecuta su ítem, sin menú abierto abre el menú; convive con `Alt+1…8` y `Ctrl+S` existentes.
- `feat(menu)`: el menú **Ver** muestra **checks** con la visibilidad real de cada panel (Plan, Consola, laterales) y los **atajos** (`Ctrl+S`, `Ctrl+Shift+P`, `Alt+1…8`) como texto secundario junto a sus ítems.
- `test`: mnemónicos/checks/`Alt+letra` en el componente y el menú Ejecutar de punta a punta; `npm test` **107/107**, build OK, verificación visual del desplegable.

## 2026-12-08 — UC-42a: Menú principal de escritorio (paso 20)

- **UC-42a** (`docs/use-cases/UC-42a-menu-escritorio.md`) + Issue [#95](https://github.com/DamianGuidone/RewindDB/issues/95) + rama `feat/menu-escritorio`.
- `feat(web)`: barra de menú clásica de escritorio —**Archivo, Editar, Ver, Ejecutar, Herramientas, Ayuda**— sobre la barra de tareas. Cada ítem invoca los **mismos `Command[]`** que la paleta `Ctrl+Shift+P` (una sola fuente de acciones); la paleta y el menú comparten también los comandos nuevos **Formatear SQL** y **Guardar como…**.
- `feat(web)`: navegación completa por teclado —abrir con clic/Enter/↓, ↑/↓ dentro del menú, ←/→ entre menús (también con hover), Enter ejecuta, Esc cierra y devuelve el foco al botón del menú, clic afuera cierra—.
- `test`: componente `MenuBar` (apertura, ejecución, teclado) y el menú Ejecutar de punta a punta en `App` (llega a la confirmación de apply sin aplicar); `npm test` **106/106**, build OK, 492 claves `.resx`, menú verificado visualmente.

## 2026-12-08 — UC-40b: Zonas medio operativas (paso 19)

- **UC-40b** (`docs/use-cases/UC-40b-zonas-medio.md`) + Issue [#93](https://github.com/DamianGuidone/RewindDB/issues/93) + rama `feat/dock-zonas-medio`.
- `feat(layout)`: las **siete zonas** pedidas están operativas como `DockPanel`s persistidos. Nuevas: **`left-middle`** (detalle del script abierto), **`right-middle`** (Preview de impacto + sugerencia IA junto al editor) y **`bottom-middle`** (Consola de pruebas sobre Ejecución). Nacen cerradas —el editor conserva su área útil— y se abren desde la barra de tareas, sus tiras, o solas al ejecutar preview/prueba desde el editor.
- `fix(web)`: las señales de preview/prueba ya no se pierden si su panel monta tarde (los contadores de señal arrancan en 0) —bug latente que la nueva ubicación dejó al descubierto—.
- `test`: zonas medio cerradas/abiertas con persistencia y los flujos de preview/consola en su nueva casa; `npm test` **103/103**, build OK, 482 claves `.resx`, layout verificado visualmente.

## 2026-12-08 — UC-40a: Laterales e inferior en el layout persistido (paso 18)

- **UC-40a** (`docs/use-cases/UC-40a-migracion-dock.md`) + Issue [#91](https://github.com/DamianGuidone/RewindDB/issues/91) + rama `feat/dock-migracion-izq-abajo`.
- `feat(layout)`: **`DockPanel` suma altura** para zonas inferiores (resize horizontal en el borde superior, doble clic para restablecer) y el registro único de paneles (`appState.panels`, con zona y tamaños por defecto) alimenta actividad, barra de tareas y docking.
- `feat(web)`: la barra lateral izquierda y el panel inferior dejaron de ser estado suelto y son **`DockPanel`s del layout v1** (`left` 280px, `bottom` 220px): apertura, pin, ancho/alto y vista/tab activos **persisten entre sesiones** y se restauran tal cual. El Plan sigue a la derecha y la barra de tareas conserva sus toggles.
- `test`: persistencia de izquierda e inferior en `App` (contraer/reabrir conserva la vista), más los ajustes de nombres accesibles que la migración exigió; `npm test` **102/102**, build OK.

## 2026-12-08 — UC-39b: Personalizar la barra de tareas (paso 17)

- **UC-39b** (`docs/use-cases/UC-39b-personalizar-barra.md`) + Issue [#89](https://github.com/DamianGuidone/RewindDB/issues/89) + rama `feat/taskbar-personalizar`.
- `feat(web)`: modo **Personalizar** en la barra de tareas —por acceso: **‹/›** para mover, **×** para quitar y **arrastre por puntero** con línea de inserción (mismo patrón que la secuencia)—; menú **«Agregar acceso»** con el catálogo completo de paneles y comandos; presets **Mínima / Trabajo / Completa** y **Restablecer barra**.
- `feat(layout)`: la lista ordenada de accesos persiste en `rewinddb.layout.v1` (`layout.taskBar`); quitar un acceso no altera su panel —al volver a agregarlo está exactamente como estaba—.
- `test`: personalización completa en el componente (mover, quitar, agregar, presets, restablecer) y persistencia del layout; `npm test` **101/101**, build OK, 475 claves `.resx`, verificación visual del modo personalizar.

## 2026-12-08 — UC-39a: Barra de tareas superior con toggles (paso 16)

- **UC-39a** (`docs/use-cases/UC-39a-barra-tareas.md`) + Issue [#87](https://github.com/DamianGuidone/RewindDB/issues/87) + rama `feat/taskbar-toggles`.
- `feat(web)`: franja superior **`.task-bar`** con accesos icono+etiqueta a cada panel (Archivos, Orígenes, Plan, Snippets, Conexión, Ejecución, Consola, Historial) y comandos frecuentes (paleta, manual). Cada acceso **muestra u oculta** su panel con un clic, marca el activo (`aria-pressed`) y lleva nombre accesible propio («Mostrar u ocultar: Plan») para no colisionar con la barra de actividad.
- `feat(layout)`: la lista de accesos vive en el layout v1 (`taskBar`), con defaults seguros; como el estado de cada panel (zona, tamaño, pin, apertura) persiste ahí, al volver a mostrar un panel **recupera exactamente el estado en que estaba** —también tras recargar—.
- `test`: estado de layout con barra (defaults/inválida/persistencia), componente `TaskBar` y el toggle completo desde la barra en `App`; `npm test` **100/100**, build OK, 464 claves `.resx`.

## 2026-12-08 — UC-38: `DockPanel` base y Plan en zona derecha (pasos 14+15)

- **UC-38** (`docs/use-cases/UC-38-dockpanel-plan-derecha.md`) + Issue [#85](https://github.com/DamianGuidone/RewindDB/issues/85) + rama `feat/dockpanel-plan-derecha`. Primeros dos pasos de la cola de layout de escritorio (#83).
- `feat(layout)`: **`DockPanel` genérico** —header con ícono, título, badge y acciones; estado fijado (pin) con auto-ocultar y *peek* por hover/foco; colapso a tira de ícono; resize por mouse y teclado reutilizando `ResizeHandle` (ahora invertible para bordes derechos, con doble clic para restablecer)—. Todo panel futuro hereda de acá.
- `feat(layout)`: **estado de layout versionado** (`rewinddb.layout.v1`): zona, apertura, pin, ancho/alto por panel, con defaults seguros ante JSON inválido o versión distinta y migración de la preferencia previa `rewinddb.planOpen`.
- `feat(web)`: el **Plan** dejó el panel superior y vive en la **zona derecha** (460px por defecto) como dock anclado, redimensionable y colapsable; el botón de actividad «Plan» lo despliega. El editor conserva su alto probado de 420px dentro de la columna central.
- `test`: estado de layout (defaults, inválido, migración, persistencia), `DockPanel` (estados, peek, resize) y el flujo completo de la SPA; `npm test` **95/95**, build OK, 462 claves `.resx`, drag real con mouse vía CDP reordenando con el panel a la derecha.

## 2026-12-08 — UC-37: Panel de secuencia de trabajo, drag por puntero y resaltados

- **UC-37** (`docs/use-cases/UC-37-panel-secuencia-trabajo.md`) + Issue [#79](https://github.com/DamianGuidone/RewindDB/issues/79) + rama `feat/panel-secuencia-trabajo`. Pedido del usuario tras probar el listado: panel aparte como panel de trabajo, mejores resaltados y corrección del drag & drop que no funcionaba.
- `feat(web)`: el Plan dejó la barra lateral angosta y vive como **panel de trabajo** sobre el editor (encabezado con conteo y ayuda, colapsable con persistencia, tabla con scroll propio y encabezado fijo). El botón de actividad «Plan» lo despliega/desplaza.
- `fix(web)`: el arrastre ahora es **por puntero** desde el handle (⠿): el `draggable` HTML5 sobre la fila no iniciaba en el navegador; hay línea de inserción visible, commit al soltar y botones ↑/↓ como alternativa. Verificado con mouse real vía CDP (una fila bajó de posición y el orden persistió) además del test de puntero.
- `feat(web)`: resaltados serios y legibles en la secuencia —número como badge (relleno si está seleccionado para ejecutar), fila abierta en el editor con barra de acento, chips «con rollback»/«sin rollback»/«borrador listo» con borde propio, grupos de carpeta como banda— en vez de texto coloreado suelto.
- `test`: arrastre por puntero persistido y colapso del panel; `npm test` **84/84**, `npm run build` OK, 457 claves `.resx`; capturas del manual recapturadas con la interfaz nueva.

## 2026-12-08 — UC-35 + UC-36: Secuencia con drag & drop, comparación dividida y acceso libre a carpetas

- **UC-35** (`docs/use-cases/UC-35-secuencia-drag-compare.md`) + Issue [#76](https://github.com/DamianGuidone/RewindDB/issues/76) y **UC-36** (`docs/use-cases/UC-36-acceso-local-carpetas.md`) + Issue [#77](https://github.com/DamianGuidone/RewindDB/issues/77), misma rama `feat/secuencia-drag-compare` (commits separados). Pedido del usuario: recuperar la comodidad del prototipo —gestionar el listado, comparación en pantalla principal— y poder recorrer el árbol local libremente.
- `feat(web)`: el Plan es ahora la **secuencia**: scripts agrupados por carpeta, reordenamiento con **drag & drop** (y botones ↑/↓ accesibles), orden persistido en el navegador y respetado por ejecución; el editor suma el modo **Original vs rollback** (definición vigente en BD contra el `_VOLVER.sql` editable) en el diff dividido a pantalla principal, junto a los modos vs rollback y vs BD.
- `feat(api)`: `BuildExecutionPlan` acepta `orderedPaths` (la selección enviada define la secuencia) y lo propagan plans/apply/preview; `/api/rollback` suma `SelectedPaths` opcional y ordena antes de invertir. OpenAPI/`schema.d.ts` regenerados.
- `feat(rutas)`: sin `AllowedRoots` explícito, las raíces por defecto son las **unidades locales** de la máquina donde corre la API (+cwd/temp) — antes sólo cwd/temp—; con configuración explícita no se expande nada. Textos y docs con la advertencia de no exponer la API sin restringir.
- `test`: orden del cliente en backend, reordenamiento persistido que llega a apply en ese orden, modo Original vs rollback, y política de rutas con unidades locales; `npm test` **82/82**, `dotnet test` **92+3**, builds OK, browse E2E verificado (roots `C:\ D:\ E:\ F:\`), capturas recapturadas con la interfaz nueva, 453 claves `.resx`.

## 2026-12-08 — UC-34: Publicación v0.2.0, GitHub Pages con capturas y repo protegido

- **UC-34** (`docs/use-cases/UC-34-publicacion-pages.md`) + Issue [#74](https://github.com/DamianGuidone/RewindDB/issues/74) + rama `feat/pages-publicacion`.
- `feat(pages)`: Pages habilitado (`build_type=workflow`, homepage del repo) y sitio rediseñado —hero y sección *Interfaz* con las 5 capturas reales de la GUI (`docs-site/img/`), badges y textos a v0.2.0/91 tests, capa `RewindDB.Web` SPA en lugar de la Avalonia retirada, estado/roadmap actualizados—; el merge a `main` dispara el deploy del workflow existente.
- `feat(readme)`: sección **Capturas** con la ventana principal y la consola de pruebas, bullets de rollback desde BD/grilla/debug/planes/manual guiado y conteo de tests actualizado.
- `chore(repo)`: **protección de rama `main`** por API —PR obligatorio, check `quality-gates` estricto, `enforce_admins=true`, sin force-push ni deletes—: el repo es público (se puede ver/forkear, MIT) pero nadie lo modifica sin un PR mergeado por el owner.
- `release`: bump a **0.2.0** del paquete (`DamianGuidone.RewindDB`) y GitHub Release con el `.nupkg` adjunto. El push a nuget.org permanece manual (requiere la API key del autor).

## 2026-12-08 — UC-33: Caché PWA obsoleta y MANUAL_USUARIO atrasado

- **UC-33** (`docs/use-cases/UC-33-cache-pwa-manual.md`) + Issue [#72](https://github.com/DamianGuidone/RewindDB/issues/72) + rama `fix/sw-cache-manual`. Detectado por el usuario («creo que no estás modificando el manual dentro de la aplicación»): el manual integrado sí había cambiado (UC-32), pero el service worker servía el shell viejo desde caché tras cada deploy.
- `fix(pwa)`: `sw.js` pasa a `rewinddb-v2` (la activación elimina `v1`) y las navegaciones van **network-first** con respaldo en caché; assets con hash cache-first y `/api/*` siempre por red. Un deploy nuevo ahora se ve al recargar.
- `docs`: `MANUAL_USUARIO.md` actualizado al flujo actual —generar rollbacks desde la BD, vista Rollback, diff vs BD, ejecutar selección, grilla SSMS, depuración por pasos, planes, manual guiado (§6.4)—, endpoints nuevos en §9.1 (`object-definition`, `explain`, `connections/test`, `journal/list`, `ai/status`), fila de reversibilidad en §12, receta A renumerada y «447 claves» en §13.
- `test`: expectativas PWA a v2 + `navigate`; pwa 3/3 y build OK con el SW nuevo en `dist`.

## 2026-12-08 — UC-32: Manual GUI guiado con pasos y capturas del sistema

- **UC-32** (`docs/use-cases/UC-32-manual-guiado.md`) + Issue [#70](https://github.com/DamianGuidone/RewindDB/issues/70) + rama `feat/manual-gui-visual`. Pedido del usuario: el programa es difícil de entender desde cero; reforzar el manual de la GUI con lectura cómoda y capturas.
- `feat(web)`: `ManualDialog` como recorrido de aprendizaje —orden guiado, pasos numerados accionables, consejo destacado por sección, navegación **Anterior/Siguiente** con progreso («n de 13») y diálogo más ancho— con **5 capturas reales** del sistema (primera prueba/grilla, archivos, plan, ejecución e interfaz general), tomadas navegando la SPA con datos sintéticos (carpeta demo + SQLite en memoria; Edge headless+CDP porque el browser integrado necesita ventana visible). Las capturas abren a tamaño completo al hacer clic.
- `docs`: las mismas imágenes en `docs/manual/` y embebidas en `GUI_MANUAL.md` (§3, §5, §7, §8 y §9).
- `test`: recorrido guiado (pasos, captura y avance con Siguiente); `npm test` **80/80**, `npm run build` OK (imágenes en `dist/manual/`), 447 claves `.resx`, verificación visual del diálogo.

## 2026-12-08 — UC-31: Grilla SSMS, depuración por pasos y planes de ejecución

- **UC-31** (`docs/use-cases/UC-31-grilla-debug.md`) + Issue [#68](https://github.com/DamianGuidone/RewindDB/issues/68) + rama `feat/grilla-debug`. Pedido del usuario: grilla de resultados como Management Studio, debug donde sea posible y visualización de planes.
- `feat(api)`: `DbQueryResult` + `IDbSession.QueryWithColumnsAsync` (nombres reales de columna) propagados a `TrialStatementDto.Columns`; `POST /api/explain` con `ExplainPlanner` —JSON (PostgreSQL/Cockroach/MySQL/MariaDB/DuckDB), SHOWPLAN_XML (SQL Server), texto (SQLite)— sin ejecutar nunca la sentencia (sólo SELECT/WITH). OpenAPI/`schema.d.ts` regenerados, 0 advertencias.
- `feat(web)`: `ResultsGrid` estilo SSMS (encabezados, numeración, NULL, copiar TSV/CSV), `ExecutionPlanView` (árbol JSON / texto) tras **Ver plan**, y depuración por pasos en la consola: lista de sentencias (`splitStatements` respeta literales/comentarios/`GO`), breakpoints accesibles, **Paso/Continuar/Detener y descartar** sobre el trial y línea actual resaltada en Monaco. Alcance honesto: el paso es por sentencia (dentro de un SP es atómico); el debugger nativo de SSMS no es viable desde la web y `plpgsql_debugger` queda futuro.
- `test`: 4 tests .NET nuevos (SQLite real con columnas + planificador) y 9 de SPA (grilla/copia, divisor, plan y flujo de depuración completo); `npm test` **79/79**, `dotnet test` **91+3**, smoke E2E SQLite (columnas y plan), 412 claves `.resx`.

## 2026-12-07 — UC-30: Rollback autogenerado desde la BD y diff contra el original

- **UC-30** (`docs/use-cases/UC-30-rollback-desde-bd.md`) + Issue [#66](https://github.com/DamianGuidone/RewindDB/issues/66) + rama `feat/rollback-desde-bd`. Especificación commiteada antes del código (`c5d756c`, ampliada con la revisión de la simplificada `ApplyDB.py` en `f98dc24`).
- `feat(api)`: `POST /api/object-definition` sólo lectura —parsea el objeto del script, trae su definición vigente del catálogo (SQL Server `sys.sql_modules`, PostgreSQL/Cockroach `pg_get_*def`, MySQL/MariaDB `SHOW CREATE`, SQLite `sqlite_master`) y deriva el rollback determinista (recrear si existe, `DROP IF EXISTS` si es nuevo); fuera de la matriz responde `Supported=false`. OpenAPI y `schema.d.ts` regenerados.
- `feat(web)`: Plan accionable (badge por fila, **Generar** individual, **Generar faltantes (n)** y **Guardar generados (n)** en lote); editor con vista **Script | Rollback** editable, comparación en 3 modos (*Editor / Diff vs rollback / Diff vs BD* con «Usar original como rollback») y **Ejecutar selección** + **Rollback con selección** vía la Consola de pruebas —patrones recuperados de `ApplyDB.py`, cuyo diff era script↔rollback y no tenía editor de rollback en la SPA—.
- `test`: 14 tests .NET del parser/catálogo/rollback y 3 de la SPA (flujo completo de generación, diff vs BD, selección); `npm test` **70/70**, `dotnet test` **87+3**, builds OK, smoke SQLite del endpoint (existente/nuevo/sin objeto), 398 claves `.resx`.

## 2026-12-07 — UC-29: PWA instalable (decisión escritorio/PWA)

- **UC-29** (`docs/use-cases/UC-29-pwa-instalable.md`) + Issue [#51](https://github.com/DamianGuidone/RewindDB/issues/51) + rama `feat/pwa-instalable`. Gate cumplido: el usuario eligió **PWA instalable** (Tauri diferido por costo de toolchain/firma/empaquetado .NET; Electron descartado). Spec commiteada antes del código (`664c4b6`).
- `feat(web)`: `manifest.webmanifest` (standalone, colores de la app), íconos 192/512/maskable generados por programa (cilindro + flecha rewind), `sw.js` con pre-cache del shell y **`/api/*` siempre por red**, registro del SW sólo en producción y enlaces en el HTML.
- `test`: manifest instalable con íconos existentes, bypass de API en el SW y enlace en el HTML; `npm test` **67/67**, `npm run build` OK (dist con manifest/sw/íconos). **Plan de completitud GUI completo (UC-17→UC-29).**

## 2026-12-07 — UC-28: Ayuda contextual, onboarding y accesibilidad

- **UC-28** (`docs/use-cases/UC-28-ayuda-contextual.md`) + Issue [#50](https://github.com/DamianGuidone/RewindDB/issues/50) + rama `feat/ayuda-contextual`. Especificación commiteada antes del código (`5623be0`).
- `feat(web)`: botón **`?`** junto al título de cada panel (Archivos, Orígenes, Plan, Conexión, Snippets, Ejecución, Preview, Consola, Historial) que abre el manual integrado en su sección —incluye sección nueva *Snippets*—; tarjeta **Primeros pasos** sobre el editor (elegir motor → insertar snippet/escribir SQL → primera prueba, con navegación directa y ocultado persistido, se completa sola); foco inicial en el manual y `aria-live` en la barra de estado.
- `test`: apertura contextual desde Archivos y ciclo del onboarding; `npm test` **64/64**, `npm run build` OK, 376 claves `.resx`.

## 2026-12-07 — UC-27: Snippets con búsqueda y propios

- **UC-27** (`docs/use-cases/UC-27-snippets-profesional.md`) + Issue [#49](https://github.com/DamianGuidone/RewindDB/issues/49) + rama `feat/snippets-profesional`. Especificación commiteada antes del código (`8aab1d5`).
- `feat(web)`: buscador por título/SQL en el panel, **snippets propios** por motor en `localStorage` (crear con título/motor/SQL/rollback opcional, insertar, copiar y eliminar), y comentarios del catálogo neutros (`-- <table>`) para que el SQL insertado no dependa del idioma de la GUI.
- `test`: filtro, creación+persistencia, inserción desde el editor y borrado; `npm test` **62/62**, `npm run build` OK, 367 claves `.resx`.

## 2026-12-07 — UC-24: Consola de pruebas completa

- **UC-24** (`docs/use-cases/UC-24-consola-completa.md`) + Issue [#46](https://github.com/DamianGuidone/RewindDB/issues/46) + rama `feat/consola-completa` (Paso 8 retomado tras el 9). Especificación commiteada antes del código (`8a7c38b`).
- `feat(api)`: `TrialDto.ExpiresAtUtc` = `LastActivityAt + RewindDB:TrialIdleMinutes` (la misma config del worker de expiración). OpenAPI regenerado.
- `feat(web)`: cuenta regresiva `Expira en m:ss` en la consola (se renueva con heartbeat y cada ejecución, igual que `Touch` en el servidor), **historial de la sesión** (máx. 10: hora, primera línea, sentencias, errores) con *Repetir* por fila, y **Exportar resultados** a CSV.
- `test`: cuenta regresiva, historial+repetir y exportación en `TrialPanel.test`; smoke de `expiresAtUtc`. `npm test` **61/61**, `dotnet test` 73+3 omitidos, 361 claves `.resx`.

## 2026-12-07 — UC-26: Orígenes remotos completo

- **UC-26** (`docs/use-cases/UC-26-origenes-completo.md`) + Issue [#48](https://github.com/DamianGuidone/RewindDB/issues/48) + rama `feat/origenes-completo` (Paso 9 directo; UC-24 sigue pendiente antes de UC-28). Especificación commiteada antes del código (`eac46f9`).
- `feat(web)`: la carpeta de salida se elige desde el árbol permitido (`FolderTree`), al elegir un conjunto se ve la **preview** (archivos, tipo y contenido desplegable, recorte a 4000 caracteres) antes de materializar, y las opciones se guardan como **preset por origen** en `localStorage` (se restauran solas al volver a ese origen).
- `test`: explorador de salida, preview sin materializar todavía y ciclo completo de preset; `npm test` **60/60**, `npm run build` OK, 357 claves `.resx`. Sin cambios de API.

## 2026-12-07 — UC-25: Historial y journal del servidor (Paso 9)

- **UC-25** (`docs/use-cases/UC-25-historial-journal.md`) + Issue [#47](https://github.com/DamianGuidone/RewindDB/issues/47) + rama `feat/historial-journal`. Especificación commiteada antes del código (`4dea6c3`). UC-24 (consola) queda pendiente antes de UC-26.
- `feat(api)`: `IDbSession.ListJournalAsync` + `JournalListSql` por dialecto en `RelationalSessionBase` y los 7 proveedores; `POST /api/journal/list` (patrón UC-18) → entradas script/fecha.
- `fix(aplicar)`: el journal se escribía **después** del commit por script y moría con la sesión —no persistía entre sesiones—. Ahora el insert va dentro de la misma transacción, antes del commit (test de persistencia entre sesiones).
- `feat(web)`: sección *Journal en el servidor* en *Historial* (cargar + filtro por texto) y columna Resultado legible (Correcto/Con errores en vez del conteo de mensajes).
- Verificación: `npm test` **59/59**, `dotnet test` **73 superados + 3 omitidos**, smoke HTTP (apply + list con entrada y fecha), 354 claves `.resx`.

## 2026-12-07 — UC-23: Preview e IA completos

- **UC-23** (`docs/use-cases/UC-23-preview-ia-completos.md`) + Issue [#45](https://github.com/DamianGuidone/RewindDB/issues/45) + rama `feat/preview-ia-completo`. Especificación commiteada antes del código (`655c988`).
- `feat(api)`: `GET /api/ai/status` —Ollama por sonda `GET /api/version` (timeout 2 s) y Gemini por presencia de `REWINDDB_AI_KEY`, con modelo/endpoint de detalle y sin secretos—. OpenAPI regenerado.
- `feat(web)`: el preview se **exporta a CSV** (blob, escape RFC 4180) y muestra nota accionable con warnings; `AiPanel` consulta el estado al montar: con proveedor listo lo muestra, sin ninguno avisa qué configurar y deshabilita *Sugerir rollback*.
- `test`: exportación CSV (contenido por blob), IA sin configurar deshabilitada, smoke real de `/api/ai/status`. `npm test` **58/58**, `dotnet test` 71+3 omitidos, 350 claves `.resx`.

## 2026-12-07 — UC-22: Ejecución profesional

- **UC-22** (`docs/use-cases/UC-22-ejecucion-profesional.md`) + Issue [#44](https://github.com/DamianGuidone/RewindDB/issues/44) + rama `feat/ejecucion-profesional`. Especificación commiteada antes del código (`375dd9b`).
- `feat(api)`: `ExecutionResultDto.Scripts` (`ScriptResultDto` por script) mapeado desde `ExecutionReport.Results` —el dominio ya lo modelaba, la API lo descartaba—. OpenAPI regenerado.
- `feat(web)`: tabla de resultados por script (estado legible + mensaje), **Cancelar ejecución** con `AbortSignal` y aviso sin alerta, **Reintentar fallidos** acotado a los errores vía la confirmación habitual, y checkbox de **simulación dry-run** (antes fijo en `false`).
- `test`: reintento acotado, cancelación con fetch colgado y dry-run en el payload; smoke HTTP SQLite (Success/Error por script). `npm test` **56/56**, `dotnet test` 71+3 omitidos, 347 claves `.resx`.

## 2026-12-07 — UC-21: Editor profesional

- **UC-21** (`docs/use-cases/UC-21-editor-profesional.md`) + Issue [#43](https://github.com/DamianGuidone/RewindDB/issues/43) + rama `feat/editor-profesional`. Especificación commiteada antes del código (`3477903`).
- `feat(web)`: **Formatear SQL** propio y conservador (protege strings/comentarios; cláusulas en su línea), **Guardar como…** con guarda anti-sobrescritura vía browse que abre el archivo nuevo en su tab, **detección de cambios externos** (foco + cada 30 s: recarga si está limpio, banner *Recargar/Mantener* si hay borrador) y **completado Monaco** con keywords del motor + 5 snippets con tabstops.
- `test`: unidad del formateador (3) y flujos GUI de formato/guardar-como/cambio externo; `npm test` **53/53**, `npm run build` OK, 338 claves `.resx`.

## 2026-12-07 — UC-20: Panel Plan profesional

- **UC-20** (`docs/use-cases/UC-20-plan-profesional.md`) + Issue [#42](https://github.com/DamianGuidone/RewindDB/issues/42) + rama `feat/plan-profesional`. Especificación commiteada antes del código (`d7026dd`).
- `feat(web)`: `FolderTree` compartido (extraído de *Archivos locales*) para elegir ambas carpetas desde el árbol permitido; selección masiva **Todo/Ninguno/Invertir** sobre la selección efectiva; línea de estadísticas del plan; botón **Actualizar** y refresco automático tras guardar (`planRefreshed` conserva documento y contenido).
- Corrección incluida: checkboxes, columna Sí/No, estadísticas e invertir ahora leen la selección efectiva (`selectedPaths`), no el plan viejo.
- `test`: explorador en el Plan, selección masiva, estadísticas y refresco post-guardado; `npm test` **47/47**, `npm run build` OK, 332 claves `.resx`.

## 2026-12-07 — UC-19: Archivos locales completo

- **UC-19** (`docs/use-cases/UC-19-archivos-completo.md`) + Issue [#41](https://github.com/DamianGuidone/RewindDB/issues/41) + rama `feat/archivos-completo`. Especificación commiteada antes del código (`22b0dc8`).
- `feat(api)`: `ScriptBrowseDto` suma `Files` (`.sql` inmediatos) y `PUT /api/scripts/content` crea el archivo cuando el directorio padre existe y está permitido (404 si no), sin tocar la validación `AllowedPathPolicy`.
- `feat(web)`: árbol carpeta+archivo con apertura en el editor (también desde la tabla), recientes (5 en `localStorage`), filtro por nombre, creación de `.sql` con guarda anti-sobrescritura y **Actualizar** que conserva las marcas.
- `test`: apertura desde árbol, refresco con marcas, filtro, creación y recientes; smoke HTTP de browse+PUT. `npm test` **46/46**, `dotnet test` 71+3 omitidos, 328 claves `.resx`.

## 2026-12-07 — UC-18: probar conexión real

- **UC-18** (`docs/use-cases/UC-18-probar-conexion.md`) + Issue [#40](https://github.com/DamianGuidone/RewindDB/issues/40) + rama `feat/probar-conexion`. Especificación commiteada antes del código (`36e8c22`).
- `feat(api)`: `POST /api/connections/test` — abre con el proveedor y `VerifyAsync` (mismo patrón que trials), sin password en el body; responde `ConnectionTestResultDto` con nombre del motor y `DdlReversible`; errores del proveedor → 400 legible. OpenAPI regenerado.
- `feat(web)`: el botón del panel de conexión ahora **prueba de verdad** (antes sólo validaba en cliente y decía «Aplicar»): muestra `\<Motor\> OK · DDL reversible/NO reversible` o el error; y los campos del paquete se pasan localizados desde la SPA (es/en).
- `test`: GUI contra mock (SQLite OK + reversibilidad, body sin password); smoke HTTP real (SQLite OK, PostgreSQL inválido 400). `npm test` **44/44**, `dotnet test` 71+3 omitidos, 321 claves `.resx`.

## 2026-12-07 — UC-17: shell y barra de estado profesionales

- **UC-17** (`docs/use-cases/UC-17-shell-estado-profesional.md`) + Issue [#39](https://github.com/DamianGuidone/RewindDB/issues/39) + rama `feat/shell-estado-profesional`. Especificación commiteada antes del código (`2d21265`); el plan de completitud entró por PR #52.
- `feat(web)`: la barra de estado es accionable —Motor/Base abren *Conexión*, el conteo abre *Plan*, «Cambios sin guardar» guarda el script y, con error de API, aparece **Reintentar**— y el editor suma preferencias persistidas (tamaño de fuente, ajuste de línea, minimapa) aplicadas a Monaco en vivo.
- `test`: navegación desde la barra, guardado desde el indicador y persistencia de preferencias; 316 claves `.resx`. `npm test` **43/43**, `npm run build` OK.

## 2026-12-07 — Plan de completitud GUI (Etapas 18–30)

- `docs(PLAN_COMPLETITUD_GUI)`: relevamiento panel por panel (shell, archivos, orígenes, plan, conexión, editor, ejecución, preview, consola, snippets, historial, IA, ayuda, preferencias) y cola de 13 unidades (**UC-17→UC-29**, Issues #39–#51), una por interacción, desde la barra de estado y la prueba de conexión real hasta la decisión escritorio/PWA (gate). Sin cambios de código en esta entrada.

## 2026-12-07 — UC-16: auditoría y publicación `v0.1.0`

- **UC-16** (`docs/use-cases/UC-16-publicacion-v010.md`) + Issue [#1](https://github.com/DamianGuidone/RewindDB/issues/1) + rama `feat/publicacion-v010` (cola T3; gate confirmado por el usuario). Especificación commiteada antes del código (`a724946`).
- `docs`: licencias actualizadas contra los `PackageReference` reales (Avalonia removido, versiones corregidas) con aviso Oracle explícito; README con instalación desde el Release y conteo de tests al día; paquete con `PackageReadmeFile` + `RepositoryUrl`.
- Verificación: `scripts/audit-secrets.sh` OK; `dotnet pack -c Release` + `dotnet tool install` desde carpeta limpia → `rewind providers` lista los 9 motores.
- **Publicación:** Release `v0.1.0` en GitHub con el `.nupkg` adjunto y repo de vuelta a público. Push a nuget.org queda manual (API key del usuario). **Cola T0–T3 completa.**

## 2026-12-07 — UC-15: tests de integración opcionales

- **UC-15** (`docs/use-cases/UC-15-tests-integracion.md`) + Issue [#5](https://github.com/DamianGuidone/RewindDB/issues/5) + rama `feat/tests-integracion` (cola T2). Especificación commiteada antes del código (`2c80116`).
- `test`: `IntegrationFactAttribute` (xUnit 2.9: `Skip` según variables de entorno, ya que `Assert.Skip` es de v3) e `IntegrationTests` con `Category=Integration`: Git local real autocontenido (repo temporal vía factory) y GitHub/Azure/GitLab gateados por sus variables, con timeout de 60 s y falla clara si el servicio no responde.
- `ci`: Puerta 4 excluye también `Integration` — nunca corren por defecto ni en CI.
- Verificación: sin credenciales `dotnet test` **71 superados + 3 omitidos**; filtro `Category=Integration`: 1 superado + 3 omitidos. Documentado en `MANUAL_USUARIO` §8.

## 2026-12-07 — UC-14: Puerta Node en CI

- **UC-14** (`docs/use-cases/UC-14-ci-puerta-node.md`) + Issue [#2](https://github.com/DamianGuidone/RewindDB/issues/2) + rama `feat/ci-puerta-node` (cola T1). Especificación commiteada antes del código (`8269c9e`).
- `ci`: Puerta 2 en `quality-gates` — `setup-node@v4` (Node 24, caché npm), build+tests de `packages/db-connection-panel` (su `dist` gitignoreado no existe en checkout limpio) y `npm ci/test/build` de la SPA, antes de las puertas .NET.
- `test(perf)`: `Cancelacion_MenosDe100Milisegundos` cancelaba por delay fijo (20 ms) y en el runner rápido terminaba sin excepción; ahora un `CancellingReporter` cancela en el primer script. Presupuesto intacto.
- Verificación: run de Actions del PR **verde en 2m14s** (secretos + Node + build `-warnaserror` + funcionales + 4 presupuestos); local Release Performance 4/4.

## 2026-12-07 — UC-13: AzureDevOpsRestClient compartido

- **UC-13** (`docs/use-cases/UC-13-azure-rest-client.md`) + Issue [#4](https://github.com/DamianGuidone/RewindDB/issues/4) + rama `feat/azure-rest-client`. Especificación commiteada antes del código (`5a5a51c`). La Etapa 12 se cerró con el merge del PR #33 y la Etapa 13 (UC-12) con el PR #34.
- `refactor(azure)`: nuevo `AzureDevOpsRestClient.GetAsync(relativeUrl)` con la única resolución org/PAT (parámetro → entorno), base `dev.azure.com/{org}` o URL directa y `Basic base64(":"+pat)`; lo usan `AzureShelvesetProvider` (con `Accept: application/json`), `AzureGitPullRequestProvider` y `SourceConnectionTester`. Firmas públicas y errores (`Falta REWINDDB_AZURE_ORG/PAT`) intactos.
- `test`: `AzureDevOpsRestClientTests` (URL nombre/URL, Basic, Accept) + ambos proveedores contra handler falso; `dotnet build` 0/0, `dotnet test` **70/70**. Seguimiento en paralelo: comentarios de planificación en #4, #2, #5 y #1.

## 2026-12-07 — UC-12: opciones por origen en Orígenes remotos

- **UC-12** (`docs/use-cases/UC-12-origenes-opciones-por-origen.md`) + Issue [#32](https://github.com/DamianGuidone/RewindDB/issues/32) + rama `feat/gui-opciones-origen`. Especificación commiteada antes del código (`aa15c8e`). La Etapa 12 se cerró antes vía PR #33 (merge `3237078` a `main`, rama GUI eliminada).
- `feat(web)`: el formulario muestra los campos que el proveedor realmente consume según el origen (`fieldsBySource`: p. ej. GitLab → Servidor+Proyecto, Git local → Ruta+Referencia base) y el `POST /api/sources/changes|materialize` sólo envía esas opciones. Sin cambios de API/CLI.
- `test`: campos visibles por origen y payload acotado verificado; `npm test` **41/41**, `npm run build` OK.

## 2026-12-07 — Planificación Etapas 12–17 (repo privado)

- El PR #31 mergeó UC-05 a UC-11 a `main`; queda un commit sin mergear en `feat/gui-ide-tabs` (`bd6c539`). El repositorio pasó a **privado** hasta la publicación.
- `docs(TASKS/AGENT)`: planificación completa con el protocolo habitual (spec UC antes del código, una unidad por vez, rama nueva desde `main`): Etapa 12 cierre de rama → UC-12 opciones por origen (Issue #32, nuevo) → UC-13 `AzureDevOpsRestClient` (#4) → UC-14 puertas CI con Node (#2) → UC-15 tests de integración opcionales (#5) → UC-16 auditoría y publicación `v0.1.0` (#1, con confirmación explícita y repo público).

## 2026-12-07 — Manual de tokens dentro de la GUI

- `feat(web)`: el manual integrado suma la pestaña **Tokens de conexión** (paso a paso por servicio, desde `.resx`) y la sección *Conexiones* de *Orígenes remotos* gana el botón **¿Cómo obtengo el token?**, que abre el manual directo en esa pestaña. El cuerpo del manual ahora admite párrafos múltiples por sección.
- `test`: flujo completo desde *Orígenes remotos* hasta la pestaña correcta; 313 claves `.resx`. `npm test` **40/40**, `npm run build` OK. (Seguimiento de UC-11 / Issue #30.)

## 2026-12-07 — Manual: cómo obtener el token de cada servicio

- `docs(MANUAL_USUARIO)`: nueva **§8.1** con el paso a paso verificado contra la documentación oficial para obtener el PAT de **GitHub** (fine-grained: `Contents`/`Pull requests` en lectura sobre repos elegidos), **Azure DevOps** (org-scoped, `Code = Read`) y **GitLab** (`read_api`), con atajos directos, expiraciones, dónde pegar cada token (GUI o variable de entorno) y notas de seguridad. `GUI_MANUAL.md` enlaza a esta sección desde *Conexiones*. (Seguimiento de UC-11 / Issue #30.)

## 2026-12-07 — UC-11: conexiones a servicios de origen

- **UC-11** (`docs/use-cases/UC-11-origenes-conexiones.md`) + Issue [#30](https://github.com/DamianGuidone/RewindDB/issues/30) + rama `feat/gui-ide-tabs`. Especificación commiteada antes del código (`fb5400d`).
- Diagnóstico: no había login en la GUI; las credenciales sólo podían venir de variables de entorno del servidor y el estado no se mostraba nunca.
- `feat(api)`: `SourceCredentialStore` en memoria (sesión → entorno) y `SourceConnectionTester` por servicio (GitHub `/user`, Azure proyectos con Basic PAT, GitLab `/api/v4/user`, Git local con LibGit2Sharp). Endpoints `GET/POST/DELETE /api/sources/connections[/{service}]` que **nunca devuelven el token**. Plumbing de token opcional en proveedores: la CLI queda intacta (sin store = sólo entorno).
- `feat(web)`: sección *Conexiones* en *Orígenes remotos* con estado por servicio, campo de token tipo password, **Probar conexión** (valida y deja en sesión) y **Quitar de la sesión**. Git local prueba la ruta de Opciones sin login.
- `test`: tester con HTTP simulado (Bearer/Basic/PRIVATE-TOKEN, inválido no guarda, repo local) y GUI sin exponer el token; 310 claves `.resx`. `npm test` **39/39**, `npm run build` OK, `dotnet build` 0/0, `dotnet test` **67/67** y smoke HTTP.

## 2026-12-07 — UC-10: explorador de carpetas en Archivos locales

- **UC-10** (`docs/use-cases/UC-10-gui-explorador-carpetas.md`) + Issue [#29](https://github.com/DamianGuidone/RewindDB/issues/29) + rama `feat/gui-ide-tabs`. Especificación commiteada antes del código (`37984f3`).
- Diagnóstico: la vista se veía vacía y `C:\RewindDB\scripts` respondía **400** por estar fuera de las raíces permitidas por defecto (directorio de trabajo + temporal); las raíces sólo se veían tras un listado exitoso.
- `feat(api)`: `GET /api/scripts/browse` con hijos inmediatos siempre dentro de `AllowedPathPolicy` (raíces al abrir, 400 fuera, 404 si no existe). OpenAPI y tipos TS regenerados.
- `feat(web)`: botón **Explorar** con árbol lazy tipo VS Code en *Archivos locales*; clic en una carpeta la carga y lista sus `.sql`. La carpeta persistida del workspace se precarga y lista sola; raíces permitidas y ayuda siempre visibles.
- `test`: explorador, precarga automática y cliente de browse; 301 claves `.resx`. `npm test` **37/37**, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 62/62 y smoke HTTP.

## 2026-12-07 — UC-09: gestión de perfiles/proyectos en Conexión

- **UC-09** (`docs/use-cases/UC-09-gui-gestion-conexion.md`) + Issue [#28](https://github.com/DamianGuidone/RewindDB/issues/28) + rama `feat/gui-ide-tabs`. Especificación commiteada antes del código (`b593470`).
- `feat(api)`: endpoints aditivos `POST/DELETE /api/profiles` y `POST/DELETE /api/projects` con upsert por nombre sobre `JsonProjectRepository` (`%AppData%\RewindDB\*.json`), validación de motor conocido y **sin contraseñas**. OpenAPI y `schema.d.ts` regenerados.
- `feat(web)`: en *Conexión*, guardar el perfil actual con nombre, lista de perfiles guardados (usar/eliminar), formulario de proyecto (nombre, perfil, base, carpetas y habilitado) con lista usar/eliminar, y campos del panel reutilizable en **dos columnas**.
- `test`: cliente (codificación de rutas), alta/uso/baja desde la GUI sin campo password; 298 claves `.resx`. `npm test` **34/34**, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 62/62 y smoke CRUD con `APPDATA` temporal.

## 2026-12-07 — UC-08: panel de snippets por motor

- **UC-08** (`docs/use-cases/UC-08-gui-snippets-por-motor.md`) + Issue [#27](https://github.com/DamianGuidone/RewindDB/issues/27) + rama `feat/gui-ide-tabs`. Especificación commiteada antes del código (`2b0b64a`).
- `feat(web)`: catálogo tipado `src/snippets/catalog.ts` con **36 snippets** (9 motores × versión/conexión, tablas, columnas y crear+insertar+consultar con rollback) y panel lateral *Snippets* filtrado por el motor activo.
- `feat(web)`: **Insertar** agrega el SQL al buffer actual (documento o Borrador) sin ejecutarlo ni sobrescribir borradores; **Copiar** informa el resultado. Sin motor se explica cómo elegirlo o usar un preset `:memory:`.
- `test`: catálogo completo (9×4) e inserción sin ejecución; 277 claves `.resx`. `npm test` **30/30**, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 62/62 y smoke sin regresiones.

## 2026-12-07 — UC-07: botones de acción con iconos

- **UC-07** (`docs/use-cases/UC-07-gui-botones-iconos.md`) + Issue [#26](https://github.com/DamianGuidone/RewindDB/issues/26): iconos SVG `save`, `search`, `check`, `close` y `undo` en la barra del editor, la consola de pruebas y el panel de ejecución, con clase `action-button`. Referencia SSMS en affordance, estética moderna retornada.
- `test`: aserción de iconos en las acciones del editor; `npm test` **26/26**, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 62/62.

## 2026-12-07 — UC-06: acciones visibles de ejecución y resultados

- **UC-06** (`docs/use-cases/UC-06-gui-acciones-resultados.md`) + Issue [#25](https://github.com/DamianGuidone/RewindDB/issues/25) + rama `feat/gui-ide-tabs`. Especificación commiteada antes del código (`9491ab1`).
- `feat(web)`: barra de acciones siempre visible en el editor —**Guardar**, **Guardar rollback**, **Analizar impacto**, **Ejecutar prueba** y **Aplicar plan…**—. Antes vivían sólo en el panel inferior y el usuario no las encontraba.
- `feat(web)`: señales `previewSignal`/`trialSignal`/`applySignal` hacia los paneles existentes. Ejecutar prueba abre la transacción si falta y ejecuta el SQL actual en un clic; Analizar muestra el reporte en Ejecución; Aplicar abre la confirmación existente sin escribir solo. Sin conexión/carpeta, la acción abre la vista correcta con tooltip explicativo.
- `test`: 3 pruebas nuevas desde el editor (prueba con resultado, análisis con reporte, apply sólo tras confirmar); 267 claves `.resx`. `npm test` **25/25**, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 62/62 y smoke sin regresiones.

## 2026-12-07 — UC-05: GUI por tabs, documentos y primera prueba inmediata

- **UC-05** (`docs/use-cases/UC-05-gui-ide-tabs-ux.md`) + Issue [#24](https://github.com/DamianGuidone/RewindDB/issues/24) + rama `feat/gui-ide-tabs` (desde `main` post-merge PR #23). Especificación y diagrama commiteados antes del código (`e51654f`).
- `feat(web)`: shell por **tabs reales** — la barra de actividad y la `tablist` lateral activan Archivos/Orígenes/Plan/Conexión/Historial (vistas ocultas montadas, sin perder estado); el panel inferior alterna Ejecución/Consola SQL con `aria-selected` correcto y sin remontar el trial.
- `feat(web)`: **documentos por tabs** con buffer por ruta, punto dirty y cierre con confirmación; **Borrador SQL** ejecutable sin archivo y presets **SQLite/DuckDB `:memory:`** en Conexión para una primera prueba sin servidor.
- `design(web)`: capa UC-05 sobre el sistema visual (tabs segmentadas, superficies, foco y scrollbars) y manual integrado ampliado a 11 pestañas (primera prueba, archivos, motores, CLI, API, configuración y fallos).
- `docs`: `GUI_MANUAL.md` y `MANUAL_USUARIO.md` actualizados al shell por tabs; 264 claves `.resx` en paridad.
- Verificación: `npm test` **22/22**, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 62/62; smoke SPA/health/404/fallback. Sin credenciales en el navegador.

## 2026-12-07 — Manual completo del sistema y de la GUI

- `docs`: `docs/MANUAL_USUARIO.md` reescrito como guía completa (instalación, configuración, CLI con todos los comandos, nueve motores, seis orígenes, API con todos los endpoints, IA, seguridad, reversibilidad, recetas, desarrollo/verificación, solución de problemas y glosario). `docs/GUI_MANUAL.md` ampliado panel por panel (barra de actividad, archivos locales, orígenes, plan, conexión, editor, ejecución, consola de pruebas, historial, paleta, atajos y fallos).
- `feat(web)`: el manual integrado ahora tiene **ocho pestañas** (seguridad, volver atrás, flujo, GUI, CLI, API, configuración y fallos) más atajos; se abre desde cabecera, barra de actividad y `Ctrl+Shift+P`.
- `i18n`: 249 claves `.resx` en paridad; JSON regenerados.
- `test`: manual cubierto en `App.test.tsx` (pestañas y navegación); 19/19 SPA, `npm run build` OK.

## 2026-12-07 — Refresh visual moderno y corrección del redimensionado

- `fix(web)`: el panel inferior crecía al arrastrar hacia abajo; se invirtió el signo del delta y las flechas de teclado en `ResizeHandle` (horizontal: arriba/ArrowUp = más alto; vertical: derecha = más ancho). Tests nuevos cubren ambos ejes.
- `design(web)`: sistema visual contemporáneo — superficies en capas, gradientes radiales suaves, blur en cabecera/barra de estado, acento azul/violeta, foco con halo, scrollbars discretas, microinteracciones y tipografía más cerrada. El alto contraste conserva negro/blanco/amarillo sin blur ni sombras.
- `test`: 19/19 pruebas de la SPA (3 nuevas de redimensionado); `npm run build` OK y `dotnet build` 0/0.

## 2026-12-07 — Refinamiento de la GUI: iconos, manual y diseño compacto

- `feat(web)`: la barra de actividad sustituye los números por **iconos SVG con tooltip** y `aria-label`; la barra de estado añade un escudo con el tooltip de seguridad; cabecera reducida a una línea (sin tagline ni badge) y paddings/gaps compactos en todo el shell. Iconos reutilizables en `components/Icons.tsx`.
- `feat(web)`: **manual de usuario integrado** (`ManualDialog`, `docs/GUI_MANUAL.md`) con seguridad por diseño, flujo, reversibilidad y atajos; accesible desde la cabecera, la barra de actividad y `Ctrl+Shift+P`. `Esc` lo cierra.
- `docs`: manual enlazado desde `docs/MANUAL_USUARIO.md` y documentos vivos; 239 claves `.resx` en paridad.
- `test`: estabilizado el flujo origen→plan (los nodos se vuelven a consultar dentro de `waitFor`/`act`); `npm test` **16/16**, `npm run build` OK, `dotnet build` 0/0 y `dotnet test` 62/62.

## 2026-12-07 — UC-04: shell tipo IDE y origen local de archivos

- **UC-04** (`docs/use-cases/UC-04-workbench-origen-local.md`) + Issue [#22](https://github.com/DamianGuidone/RewindDB/issues/22) + `docs/UX_REVIEW.md`. El usuario aprobó el workbench por fases con origen local vía API y, tras revisión intermedia, precisó el enfoque VS Code: espacio, paneles colapsables/redimensionables y superpoderes para probar BDs. Diseño commiteado antes del código (`4d8b486`).
- `feat(web)`: shell tipo IDE con barra de actividad, barra lateral y panel inferior redimensionables (`ResizeHandle`), paneles colapsables, barra de estado y paleta de comandos (`Ctrl+Shift+P`); editor Monaco central y consola de pruebas en el panel inferior. `Panel` se extrajo fuera de `App` para evitar remontados que perdían el estado local.
- `feat(api)`: `GET /api/scripts/list` (ruta canónica, raíces permitidas y `.sql` con rollback detectado), `PUT /api/scripts/content` y `PUT /api/scripts/rollback`, todos validados por `AllowedPathPolicy` y reutilizando `IScriptRepository`. `selectedPaths` en `PlanRequest`/`ApplyRequest`/`PreviewRequest` con `ApplySelection`: el usuario elige exactamente qué scripts se ejecutan. OpenAPI y cliente TS regenerados.
- `feat(web)`: `LocalFolderPanel` con casillas y raíces visibles; guardado explícito del editor (`Ctrl+S`) y del rollback sugerido por IA; resumen antes de aplicar con aviso de cambios sin guardar; historial en `localStorage` con "Repetir"; atajos `Alt+1..8`; persistencia de carpeta/motor/idioma/tema. 229 claves `.resx` en paridad.
- `fix(test)`: `PerformanceTests` usa `ThrowsAnyAsync<OperationCanceledException>` porque `TaskCanceledException` es una subclase y `Assert.ThrowsAsync` exigía el tipo exacto.
- Verificación: `dotnet build` 0/0, `dotnet test` **62/62**, `npm test` **15/15**, `npm run build` OK. Smoke HTTP: listado 200/400, guardado 200 (`a_VOLVER.sql`), selección 1/0 scripts, SPA 200, 404 API y fallback 200. Sin credenciales en el navegador.
- Rama `feat/gui-react-spa` sin merge a `main`; pendiente de decisión: fusionar o continuar con el backlog.

## 2026-12-06 — Retiro de `RewindDB.Ui` (UC-03 Fase 6, decisión ejecutada)

- **UC-03** + Issue [#21](https://github.com/DamianGuidone/RewindDB/issues/21): tras publicar `docs/PARIDAD_GUI.md`, el usuario decidió explícitamente **retirar Avalonia**. La SPA queda como único adaptador de entrega gráfica.
- `refactor(ui)`: eliminado `src/RewindDB.Ui/` (`App.axaml`, `MainWindow`, `ThemeService`, `UiDependencies`, `UiProgressReporter`, `UiTextLocalizer`, proyecto). Quitado de `RewindDB.slnx` y de las referencias de `RewindDB.Tests.csproj`; eliminado `ThemeServiceTests.cs` (2 tests propios de la GUI).
- `docs`: actualizados `README.md`, `docs/MANUAL_USUARIO.md`, `AGENT.md`, `TASKS.md`, `MIDDLE.md`, `UC-03` y `docs/PARIDAD_GUI.md` con la decisión y sus consecuencias. Se conserva la documentación histórica (UC-01, CHANGELOG y secciones previas de MIDDLE) como registro del adaptador retirado.
- Verificación: `dotnet build RewindDB.slnx` 0 errores / 0 advertencias; `dotnet test` **62/62** (antes 64/64). SPA sin cambios: `npm test` 12/12 y `npm run build` OK.
- Registrado: la verificación manual en escritorio/navegador no fue posible en este entorno (sin pantalla). Siguiente decisión pendiente: merge de `feat/gui-react-spa` a `main`.

## 2026-12-06 — UC-03 Fase 6 (en progreso): matriz de paridad

- **UC-03** (`docs/use-cases/UC-03-gui-react-spa.md`) + Issue [#21](https://github.com/DamianGuidone/RewindDB/issues/21) + rama `feat/gui-react-spa`. Diseño detallado commiteado antes de escribir la matriz (`6acd113`).
- `docs`: nuevo `docs/PARIDAD_GUI.md` con 16 filas comparando Avalonia y la SPA (origen, plan, conexión, editor, preview, apply, rollback/undo, IA, trial, resultados, idioma, temas, accesibilidad, arranque y seguridad), evidencia por fila y brechas: la SPA supera a Avalonia en rollback/undo, perfiles/proyectos, Monaco y TTL de trials; Avalonia conserva tema claro y el SPA no; verificación manual pendiente.
- `docs`: se registran las tres alternativas (conservar, retirar en commit separado o fusionar con ambas GUI) y la recomendación de **no retirar sin confirmación explícita**. La decisión se añadirá a la matriz, `AGENT.md` y este changelog cuando el usuario la comunique.
- Sin código de producción ni cambios en el backend. Verificación previa sin regresiones: `dotnet build` 0/0, `dotnet test` 64/64, `npm test` 12/12 y smoke HTTP con cultura.

## 2026-12-06 — UC-03 Fase 5: i18n y accesibilidad

- **UC-03** (`docs/use-cases/UC-03-gui-react-spa.md`) + Issue [#20](https://github.com/DamianGuidone/RewindDB/issues/20) + rama `feat/gui-react-spa`. Diseño detallado commiteado antes del código (`875b625`).
- `refactor(i18n)`: los `.resx` siguen siendo la fuente única; se añadieron 111 claves `Web*` (es-AR/en) para los textos de la SPA y se amplió `.opencode/tools/check_resx_parity.py` con `--json-out`, que valida paridad y genera `messages.es.json`/`messages.en.json`. Copia central en `E:\Damian\Proyectos\Agente`; Puerta 2i18n en CI con `git diff --exit-code`. Paridad: **187 claves**.
- `feat(web)`: `I18nProvider`/`useI18n()` con `t(key, params)`, interpolación `{0}`/`{field}`/`{2:F2}`, cambio es/en en caliente, persistencia en `localStorage`, `document.lang` y `data-contrast`; `setApiCulture` envía `?culture=` en el cliente tipado. Todos los componentes consumen claves i18n (incluidas las etiquetas del paquete `db-connection-panel`).
- `feat(api)`: `AmbientCultureTextLocalizer` resuelve `CurrentUICulture` por llamada y `RequestCultureMiddleware` lee `?culture=` o `Accept-Language` (es-AR/en, fallback es-AR). `DefaultThreadCurrentUICulture` es-AR para workers; los mensajes del reporter siguen al idioma elegido sin cambiar casos de uso.
- `feat(a11y)`: tema con variables CSS y `[data-contrast='high']` (también `--db-panel-*`), Monaco `hc-black`, enlace de salto, `:focus-visible`, `aria-live`, `lang` dinámico, tablas con `th scope`, `fieldset/legend` y `prefers-reduced-motion`.
- `test`: 2 tests nuevos de la SPA (12/12: cultura, interpolación, contraste) y 3 de .NET (64/64: localizador ambiental). `npm run build` OK, `dotnet build` 0/0. Smoke HTTP: `/api/preview?culture=en` y `Accept-Language: en-US` devuelven el aviso en inglés, `?culture=es-AR` en español; SPA 200, 404 API y fallback 200 sin regresiones.
- Rama `feat/gui-react-spa` sin merge a `main`; siguiente hito: Fase 6 (matriz de paridad y decisión sobre Avalonia).

## 2026-12-05 — UC-03 Fase 4: paridad de pantallas en la SPA

- **UC-03** (`docs/use-cases/UC-03-gui-react-spa.md`) + Issue [#19](https://github.com/DamianGuidone/RewindDB/issues/19) + rama `feat/gui-react-spa`. El diseño detallado se commiteó antes que el código (`4d0812b`).
- `feat(web)`: flujo completo en 6 pasos (origen, plan, conexión, editor, ejecución, prueba) con `App` como composition root, estado en `useReducer` (`src/state/appState.ts`) y operaciones asíncronas en `useAsync`. Componentes controlados y reutilizables en `src/components/`: `SourcePanel`, `PlanPanel`, `ConnectionFields`, `SqlEditor`, `PreviewPanel`, `ExecutionPanel`, `AiPanel`, `TrialPanel` y `ResultsPanel`.
- `feat(editor)`: Monaco servido desde el bundle (`monaco-editor@0.53.0` + `@monaco-editor/react`, `loader.config` y worker de Vite), sin CDN; diff contra el rollback, minimapa y resaltado SQL con `EngineDto.keywords`. Versión fijada por `dompurify` (aviso alto en versiones posteriores); `npm audit` → 0 vulnerabilidades. Chunk diferido y fallback accesible en tests.
- `feat(api)`: `EngineDto.Keywords` (aditivo) desde `IDbProvider.Keywords`; OpenAPI 3.1 y `schema.d.ts` regenerados, cliente TS ampliado con `Script`, `ExecutionOptions` y adaptadores de conexión sin password.
- `feat(execution)`: preview, apply/rollback/undo con confirmación en dos pasos y opciones `ExecutionOptionsDto`; sugerencia IA como texto revisable que nunca se aplica automáticamente; trial con heartbeat de 60 s sólo con pestaña visible, confirmación/descarte y cierre ante 404 por TTL.
- `test`: 5 tests nuevos de la SPA (10/10): flujo origen→plan→editor→apply, IA sin llamar a `/api/apply`, expiración 404, heartbeat visible/oculto y errores con reintento. Mock HTTP centralizado en `src/test/mockApi.ts`.
- Verificación: `dotnet build` 0/0, `dotnet test` 61/61, `npm test` 10/10, `npm run build` OK, `npm audit` limpio y smoke HTTP (`/` con bundle nuevo 200, `/api/health` ok con 9 motores y keywords, `/api/no-existe` 404, fallback SPA 200). Sin credenciales en el navegador.
- Rama `feat/gui-react-spa` sin merge a `main`; Avalonia sigue vigente. Siguiente hito: Fase 5 (i18n y accesibilidad).

## 2026-12-04 — UC-03 Fase 3: endpoints lectores, rutas permitidas y TTL de trials

- **UC-03** (`docs/use-cases/UC-03-gui-react-spa.md`) + Issue [#18](https://github.com/DamianGuidone/RewindDB/issues/18) + rama `feat/gui-react-spa`. La especificación detallada se commiteó antes que el código (`84312dd`).
- `feat(api)`: `GET /api/scripts/content` (sólo `.sql`, 400 fuera de raíz), `POST /api/sources/changes` y `/api/sources/materialize`, `GET /api/profiles` y `/api/projects`, `POST /api/trials/{id}/heartbeat`. DTOs nuevos: `ScriptContentDto`, `SourceOptionsDto`, `SourceChangesDto`, `MaterializedScriptsDto`, `ProfileDto`, `ProjectDto`. Ninguno contiene tokens ni contraseñas.
- `feat(security)`: `Infrastructure/Security/AllowedPathPolicy` resuelve rutas canónicas contra `RewindDB:AllowedRoots` (default CWD + temporal con aviso en logs); se aplica a las operaciones nuevas de archivos, sin romper los endpoints existentes.
- `refactor(reuso)`: `SourceProviderFactory` + `SourceProviderOptions` centralizan los 6 orígenes y sus alias; la CLI usa la misma fábrica que la API. Sin secretos en las opciones.
- `feat(trial)`: `Trial.LastActivityAt`, `Touch`, `TrialService.ExpireIdleAsync`, `TrialExpiryWorker` (`PeriodicTimer`, 30 s de barrido y 5 min de inactividad por defecto) y clave i18n `Trial_Expired` (76 claves en paridad). El worker revierte y elimina el trial: la siguiente llamada da 404.
- `test`: 16 tests nuevos (política de rutas, fábrica de orígenes y TTL) → 61/61; 3 tests nuevos del cliente TS → 5/5. Verificación: `dotnet build` 0/0, `npm run build` OK, OpenAPI 3.1 y `schema.d.ts` regenerados. Smoke HTTP: 200/400/404 (contenido dentro/fuera de raíz, git local sin red, perfiles/proyectos, heartbeat y expiración forzada con rollback del worker).
- Rama `feat/gui-react-spa` sin merge a `main`; siguiente hito: Fase 4 (paridad de pantallas).

## 2026-12-04 — UC-03 Fase 2: paquete reutilizable `db-connection-panel`

- `feat(package)`: `packages/db-connection-panel` — panel de conexión React publicable (`npm pack`: 27 archivos, 10,2 kB) con React como *peer dependency*, sin `fetch`, sin secretos y sin dependencia de RewindDB. Contratos: `EngineOption`, `ConnectionValue`, `ConnectionField`, `ConnectionPanelProps`, `ConnectionFieldView`, `defaultConnectionFields`, `emptyConnectionValue`, `defaultLabels` y `validateConnection` (función pura).
- `feat(i18n/a11y)`: etiquetas traducibles por `labels`, CSS opcional y temable con variables `--db-panel-*`, `aria-*`, `role="alert"` y `fieldset disabled` para estados de carga/deshabilitado.
- `docs(storybook)`: 7 historias, incluida `OtroProyecto` con esquema y etiquetas propios para demostrar el reuso; README con tabla de props, tipos, validación, temas y checklist de copia/publicación.
- `feat(web)`: la SPA consume el paquete por `file:` en el panel "Conexión"; `resolve.dedupe: ['react','react-dom']` corrige el error de *Invalid hook call* por doble copia de React. CI: Puerta 2a (paquete + Storybook) antes de la 2b (SPA).
- `test`: 8 tests Vitest del paquete, 2 de la SPA; `npm run build` genera JS + `.d.ts` + CSS; Storybook compila. Sin cambios en .NET (build 0/0, 45/45 en la Fase 1).
- Rama `feat/gui-react-spa` activa; Avalonia sigue vigente hasta la Fase 6.

## 2026-12-04 — UC-03 Fase 1: cimientos de la GUI web (`feat/gui-react-spa`)

- `feat(web)`: `src/RewindDB.Web` con Vite 7, React 19, TypeScript 5.9, Vitest + Testing Library; `App` consume `/api/health`, `/api/engines` y `/api/sources` con estados de carga y error. Cliente tipado en `src/api/client.ts` generado desde `openapi/v1.json` con `openapi-typescript`.
- `fix(api)`: la API no arrancaba en Development por DI inválido (`IDbProvider` sin registrar). Los casos de uso con proveedor se componen ahora **por request** en cada endpoint, usando `resolver.Get(Connection.ProviderId)`; esto corrige además la selección del motor (antes el singleton no seguía al request).
- `feat(api)`: `.Produces<T>()` en los 13 endpoints y DTOs `HealthDto`/`TrialStatusDto`, para que el OpenAPI 3.1 incluya esquemas de respuesta y el cliente TS se genere con tipos reales.
- `feat(web/api)`: target MSBuild `CopyWebDistToWwwroot`, `UseStaticFiles`, `MapFallbackToFile("index.html")` y 404 explícito para `/api/*` desconocido; proxy Vite→API en desarrollo. CI con Node 24 (Puerta 2) y `.gitignore` para `node_modules`, `coverage` y `wwwroot`.
- `test`: 2 tests de la SPA y smoke HTTP completo (SPA, health, planes, apply dry-run, 404 API, fallback SPA). Verificación: `npm test` 2/2, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 45/45.
- Rama `feat/gui-react-spa` activa: Avalonia sigue vigente hasta la Fase 6. Limitación documentada: `ApiProgressReporter` es singleton y mezclaría mensajes con requests concurrentes (uso local monousuario).

## 2026-12-04 — Decisión de arquitectura: GUI web React/TypeScript (UC-03)

- El usuario revisó la GUI de Avalonia y aprobó migrarla a **Vite + React + TypeScript**, SPA servida por la API, con Avalonia conviviendo hasta paridad. Fundamento: componentes reutilizables y editor Monaco/CodeMirror; **sin fundamentos de rendimiento en contra** (carga I/O-bound).
- `docs(uc)`: **UC-03** (`docs/use-cases/UC-03-gui-react-spa.md`) con 6 fases, diagrama de secuencia y criterios de aceptación; se especificó antes de escribir código de producción.
- `docs`: se reabre y registra la decisión "Avalonia para GUI" en `AGENT.md`; `TASKS.md` incorpora la Etapa 3; `MIDDLE.md` documenta los contratos previstos (props de `ConnectionPanel`, endpoints lectores, TTL de trials, i18n JSON).
- Alcance confirmado por el usuario: SPA servida por la API, GUI Avalonia en paralelo hasta paridad, componente de conexión como paquete npm con Storybook. Backend hexagonal intacto; secretos siguen por entorno (`ConnectionDto` sin password).
- Sin código de producción aún: próximo paso es la Fase 1 en la rama `feat/gui-react-spa`.

## 2026-12-04 — Issue #3: i18n de mensajes internos (`fix/i18n-mensajes-internos`)

- **UC-02** (`docs/use-cases/UC-02-i18n-mensajes-internos.md`) + **Issue [#3](https://github.com/DamianGuidone/RewindDB/issues/3)** + rama `fix/i18n-mensajes-internos`.
- `refactor(i18n)`: los mensajes de `ExecutePlan`/`RollbackRunner` ya estaban localizados desde `5e20187` (`Exec_*`, `Rollback_*`); se cierra el issue localizando los literales restantes de `Application`.
- `refactor(trial)`: `TrialRegistry` acepta `ITextLocalizer?` (default `PassthroughTextLocalizer`) y localiza `Trial_NotFound`; `TrialService.EnsureOpen` pasa a ser de instancia y usa `Trial_AlreadyClosed`; `Trial_Result` usa `Trial_Ok` en vez de `"OK"`.
- `i18n`: 3 claves nuevas por idioma (`Trial_Ok`, `Trial_AlreadyClosed`, `Trial_NotFound`). Paridad: **75 claves** con `.opencode/tools/check_resx_parity.py`.
- `test`: 5 tests nuevos en `ApplicationLocalizationTests.cs` (apply/rollback en inglés con fakes, registry por cultura, passthrough, claves de trial).
- Verificación: `dotnet build RewindDB.slnx` → 0 errores / 0 advertencias; `dotnet test` → 45/45. Smoke CLI: `plan --culture en` y `apply --culture en --dry-run` en inglés. Sin red ni motores reales.
- Integración: merge fast-forward en `main` y push; rama eliminada. Issue #3 cerrado en GitHub.

## 2026-12-04 — Issue #7: GUI real conectada (`feat/gui-real`)

- **UC-01** (`docs/use-cases/UC-01-gui-real.md`) + **Issue [#7](https://github.com/DamianGuidone/RewindDB/issues/7)** + rama `feat/gui-real`.
- `feat(ui)`: origen → materialización → carga de scripts → plan ordenado → editor lado a lado con resaltado por `IDbProvider.Keywords` y minimapa → preview → apply → sugerencia de rollback → trial con confirmación/descarte.
- `refactor(ui)`: composition root en `App`; `MainWindow` depende de `Application` + puertos del dominio; nuevos `UiDependencies` y `UiTextLocalizer` (cambio de idioma en caliente); `UiProgressReporter` localiza el resumen con `Summary`.
- `fix(ui)`: `Path` ambiguo, `ScriptFile[]` → `List<ScriptFile>`, `ExecutionPlan` pasado a `ExecutePlan` con `DryRun: false` (antes `Apply` omitía los scripts), `Watermark` → `PlaceholderText`, resumen duplicado y trial abierto al cerrar.
- `i18n`: claves `UiFolder`, `UiError`, `UiTrialNone`, `UiTrialOpen`; paridad de 72 claves verificada con `.opencode/tools/check_resx_parity.py` (copiado a `E:\Damian\Proyectos\Agente`).
- Verificación: `dotnet build RewindDB.slnx` → 0 errores / 0 advertencias; `dotnet test` → 40/40. Sin verificación manual en escritorio (entorno sin pantalla).
- Integración: merge fast-forward de `feat/gui-real` en `main` y push a `origin/main`; rama eliminada. Issue #7 cerrado en GitHub.

## 2026-12-04 — Adopción del protocolo de trabajo y documentación viva

- Registro de evaluación arquitectónica: se mantiene Clean Architecture + Ports & Adapters; no se adopta React (la UI es Avalonia) ni se proponen cambios estructurales. Ver `AGENT.md`.
- Verificación de GitHub CLI (v2.106.0, autenticado) y de los 7 issues abiertos; sin duplicados.
- Creación de `AGENT.md`, `TASKS.md`, `MIDDLE.md`, `docs/CHANGELOG.md` y `docs/use-cases/README.md`.
- Detección de WIP sin commitear del Issue #7 (GUI real) con 5 errores de compilación y 3 warnings; registrado en `TASKS.md` y `MIDDLE.md` **sin ser modificado**.
- Commit `docs(...)` con los cinco documentos vivos. El WIP del usuario queda intacto y sin commitear, a la espera de su decisión.

## 2026-12-02 — API, Impact Preview + Undo e IA gratuita

- `feat(api)`: Minimal APIs, OpenAPI 3.1 en `/openapi/v1.json` y Swagger UI en `/swagger` (`5bc62f0`).
- `feat(preview/undo)`: `PreviewImpact`, `UndoApplied`, `CountRewrite`, limpieza de journal; CLI `preview`/`undo` y endpoints `/api/preview`, `/api/undo`. Casos de uso Q1 en `docs/COLA_EJECUCION.md`.
- `feat(ai)`: `IRollbackGenerator`, Ollama local (default) y Gemini opt-in, sanitización y prompt en `docs/prompts/rollback-v1.txt`; sugerencias nunca ejecutadas automáticamente (Q2).
- `docs`: manual de usuario, entornos Docker y mapa técnico publicado en GitHub Pages (`cc6656d`, `5f02186`, `446072b`, `c9d2860`).
- Estado: 40 tests (36 funcionales + 4 de rendimiento), build 0 errores / 0 advertencias en `main`.

## 2026-12-01 — Núcleo de la herramienta

- `feat(domain/application)`: entidades, puertos y casos de uso de ejecución, trial, preview, undo e IA (`b011dbc`).
- `feat(infrastructure)`: nueve motores de BD, journal de idempotencia `rewinddb_journal`, `IClock`, repositorios de archivos y configuración JSON (`3d590b0`, `8184d6d`).
- `feat(sources)`: Azure shelvesets, Azure Git PR, GitHub rama/PR, GitLab MR y git local (`f0245a4`).
- `feat(ui/cli)`: i18n es-AR/en, temas Avalonia y comandos `rewind` (`d5d727a`, `1d918ab`).
- `test`: dominio, motores, orígenes, rendimiento e IA sin red real (`6694718`).

## Convención de entradas futuras

```
## YYYY-MM-DD — <ítulo corto>
- tipo(alcance): qué cambió — UC-XX, Issue GitHub #N, rama, commit
- Impacto: contratos/entidades/endpoints/componentes (ver MIDDLE.md)
- Verificación: dotnet build / dotnet test / criterio de aceptación
```
