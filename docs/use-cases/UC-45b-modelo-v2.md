# UC-45b — Modelo de layout v2 (árbol flexlayout) y registro de pestañas

- **ID:** UC-45b
- **Issue:** [#122](https://github.com/DamianGuidone/RewindDB/issues/122) · Plan `docs/PLAN_DOCKING_VS.md` · Motor decidido en UC-45a (flexlayout-react)
- **Rama:** `feat/uc45b-modelo-v2` (desde `main`; Etapa 54)
- **Estado:** Implementado el 2026-12-08 · Modelo v2 y migración verificados por tests (render intacto)

## Objetivo

Crear la **capa de modelo** del docking real (sin cambiar el render todavía): un árbol flexlayout v2 derivado del layout v1 con persistencia versionada y migración automática, más el **registro único de pestañas lógicas** que UC-45c va a pintar. La `App` sigue funcionando sobre v1 en este paso; nada visible cambia.

## Diseño detallado

- **Dependencia:** `flexlayout-react@0.11.2` fijada exacto (la versión probada en el spike UC-45a, MIT, ~51 kB gzip). En este paso el modelo sólo importa **tipos** del paquete (cero costo de bundle hasta UC-45c).
- **`src/layout/dockModel.ts`:**
  - **Registro `DOCK_TABS`**: toda pestaña lógica con `id`, `labelKey`, `icon` y contenedor por defecto: `files`, `sources`, `snippets`, `connection`, `history` (explorador), `detail` (izquierda-medio), `editor` (centro, especial: siempre presente), `preview` y `ai` (derecha-medio, separables), `trial` (abajo-medio), `execution` (abajo) y `plan` (derecha).
  - **`DockLayoutV2 { version: 2, model: IJsonModel, hiddenTabs: string[] }`** persistido en `rewinddb.layout.v2`. Las pestañas cerradas no están en el árbol: quedan en `hiddenTabs` para reabrirlas en su grupo (barra de tareas/menú, UC-45c). El editor nunca se oculta.
  - **`layoutV1ToDockV2(v1)`** (pura): contenedores abiertos → tabsets en una fila por su zona (izquierda, izquierda-medio, centro, derecha-medio, derecha) con pesos desde sus anchos; el centro es una columna con el editor arriba y las zonas inferiores (abajo-medio, abajo) debajo con pesos desde sus altos. Las pestañas movibles de UC-41b caen en su grupo (`tabGroup`) y orden (`tabOrder`). Contenedores flotantes en v1 → `subLayouts` tipo `float` con su rectángulo, fuera del árbol principal. Defaults de modelo: flotar interno sí, popout a ventana no, edge-dock sí.
  - **`presetDockLayoutV2(presetId, base)`**: convierte el preset v1 (`layoutWithPreset`) — las semillas de UC-45e salen de la misma conversión.
  - **Persistencia**: `parseDockLayoutV2` con defaults seguros (JSON inválido/versión distinta → se migra desde el v1 provisto), `loadDockLayoutV2` (lee v2; si no existe, migra desde `loadLayoutState()` y guarda v2 sin tocar v1) y `saveDockLayoutV2`.
- **Alcance explícitamente fuera:** render (UC-45c), gestos de arrastre/guías/borders (UC-45d) y flotantes integrados/presets sobre v2 (UC-45e). La pestaña activa inicial de cada grupo se afina en 45c cuando `App` alimente su estado (`sideView`/`bottomTab`).

## Criterios de aceptación

- [x] El modelo v2 por defecto contiene las 7 zonas como tabsets en el orden correcto, con el editor en el centro y Ejecución/Consola debajo.
- [x] Un layout v1 con el Plan cerrado migra con `plan` en `hiddenTabs` y fuera del árbol; con una pestaña movida de grupo (UC-41b) migra a su nuevo tabset respetando el orden.
- [x] Un panel flotante v1 migra a `subLayouts` float con su rectángulo intacto.
- [x] `loadDockLayoutV2` migra automáticamente desde un v1 guardado (y persiste v2); JSON inválido vuelve a defaults migrados sin romper.
- [x] Los presets v1 se convierten a v2 coherentes (Escritura: Plan oculto y detalle visible; Ejecución: Preview y trial visibles).
- [x] `npm test` **140/140** y build en verde; la app no cambia visualmente en este paso (sólo tipos importados de flexlayout, cero costo de bundle hasta UC-45c).
