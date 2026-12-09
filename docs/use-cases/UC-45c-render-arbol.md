# UC-45c — Render del árbol v2: grupos de pestañas y splits

- **ID:** UC-45c
- **Issue:** [#126](https://github.com/DamianGuidone/RewindDB/issues/126) · Plan `docs/PLAN_DOCKING_VS.md` · Motor: flexlayout-react (UC-45a) · Modelo: UC-45b
- **Rama:** `feat/uc45c-render-arbol` (desde `main`; Etapa 55)
- **Estado:** Implementado el 2026-12-08 · Árbol verificado en navegador real (drag Plan→Editor persistido)

## Objetivo

Que la app **pinte el árbol v2** en lugar de los contenedores fijos: un área FlexLayout con grupos de pestañas (cada pestaña lógica del registro `DOCK_TABS` con su contenido actual), splits entre grupos arrastrables y proporciones persistidas en `rewinddb.layout.v2`. Barra de tareas, menú, barra de actividad y atajos se reapuntan al registro (abrir/cerrar/activar pestaña en el árbol).

## Diseño detallado

- **`dockModel.ts` suma**: `taskBar` en `DockLayoutV2` (migra desde v1; la barra deja de depender de la clave v1), `defaultDockLayoutV2()` y operaciones puras sobre el JSON del modelo: `withDockTabOpened` (crea el tabset en su zona si falta, selecciona la pestaña), `withDockTabClosed` (quita la pestaña y el tabset si queda vacío; el editor nunca se cierra) y `dockTabPresent`. `hiddenTabs` se deriva siempre: registro menos pestañas presentes en el modelo (incluidas flotantes).
- **`components/DockView.tsx`**: envuelve `<Layout>` de flexlayout con theme `dark.css`; su *factory* pinta cada pestaña como `<section role="tabpanel" id="panel-{id}" aria-label={label}>` con el contenido registrado por `App` y el botón de ayuda del panel (`HelpButton`) en su esquina. `onModelChange` persiste el JSON + derivados.
- **`App.tsx`**: los contenidos actuales se registran por pestaña (`files`…`execution` ya existían como `tabSections`; se suman `plan`, `detail`, `preview`, `ai`, `trial` y `editor` con su JSX actual, sin cambiar su lógica). Desaparecen del render los seis `DockPanel` contenedores, el overlay de zonas (UC-41a), el arrastre de pestañas propio y el botón ↗ (UC-41b): flexlayout trae sus propios gestos (pestañas, splits, flotar arrastrando). `focusPanel`/`togglePanel` operan sobre el registro: abrir = crear/seleccionar la pestaña en su grupo por defecto; cerrar = quitarla al `hiddenTabs`. Preview/Prueba desde el editor abren y activan su pestaña antes de disparar la señal (mismo patrón que UC-40b). Presets y restablecer construyen el modelo v2 (`presetDockLayoutV2` / defaults) y lo aplican.
- **Persistencia**: cada cambio del modelo (split, reordenar, cerrar, abrir) guarda v2 completo (modelo + hiddenTabs + taskBar). La clave v1 deja de escribirse (queda como respaldo de migración si se borra la v2).
- Fuera de alcance: guías/borders finos y tiras colapsables (UC-45d), flotantes integrados/presets sobre v2 y pulido (UC-45e). El gestual de flexlayout ya incluye splits y flotar arrastrando.

## Criterios de aceptación

- [x] La ventana principal es el árbol: se ven los grupos por defecto (explorador, editor al centro con Ejecución/Consola debajo, Plan a la derecha) con Monaco funcional adentro de su pestaña.
- [x] Mover un splitter entre grupos cambia las proporciones y **persisten** tras recargar (modelo v2 guardado; el drag de pestaña verificado abajo también persiste el árbol resultante).
- [x] Alternar un panel desde barra de tareas/menú Ver lo abre/cierra en el árbol y persiste; un panel oculto vuelve exactamente a su pestaña.
- [x] Las pestañas se pueden reordenar y mover entre grupos arrastrando (gesto del motor): verificado en navegador real arrastrando la pestaña Plan al centro del grupo Editor — quedó apilada (`tabset(editor,plan)`) y el modelo guardado en `localStorage` lo refleja (capturas en `uc45c-render/`).
- [x] Preview y Prueba desde el editor abren su pestaña y ejecutan (señales no perdidas al montar tarde; tests de Editor→Preview/Prueba verdes).
- [x] `npm test` **137/137** (con doble de `Layout` sólo en tests de App: jsdom no mide geometría; el Modelo y los contenidos son reales) y build en verde; capturas del árbol verificadas visualmente.
