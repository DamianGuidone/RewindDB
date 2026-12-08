# UC-42a — Menú principal de escritorio (paso 20)

- **ID:** UC-42a
- **Issue:** [#95](https://github.com/DamianGuidone/RewindDB/issues/95) · Cola #83 · Plan `docs/PLAN_LAYOUT_ESCRITORIO.md`
- **Rama:** `feat/menu-escritorio` (desde `main`; Etapa 45)
- **Estado:** Implementado el 2026-12-08 · Menú de escritorio verificado visualmente

## Objetivo

La clásica **barra de menú de escritorio** —Archivo, Editar, Ver, Ejecutar, Herramientas, Ayuda— sobre la barra de tareas, que refuerza la metáfora de app de escritorio y hace descubribles las acciones. Todos los ítems invocan los **mismos comandos** (`Command[]`) que alimentan la paleta `Ctrl+Shift+P`: una sola fuente de acciones, sin duplicar lógica.

## Diseño detallado

- **Componente `MenuBar`** (`components/MenuBar.tsx`): props `menus: { id, labelKey, items: { commandId?, labelKey?, separator? }[] }[]` + `commands: Command[]` + `onOpenCommand`. Render:
  - `menubar` con botones de menú (`aria-haspopup`, `aria-expanded`); al abrir, `menu` desplegable con `menuitem`s; navegación con flechas ↑/↓ y ←/→ entre menús, `Enter` ejecuta y cierra, `Esc` cierra y devuelve el foco; clic afuera cierra.
  - Separadores entre grupos lógicos dentro de cada menú.
- **Contenido** (claves existentes, sin inventar acciones):
  - **Archivo:** Abrir carpeta de scripts (`files`), Guardar (`save`), Guardar como… (abre el editor en modo guardar-como vía comando nuevo `save-as` que enfoca el editor y despliega el panel Guardar como), Manual de usuario.
  - **Editar:** Formatear SQL (comando `format` nuevo que invoca `formatCurrent`).
  - **Ver:** toggles de cada zona/panel (los mismos de la barra de tareas: plan, laterales, Ejecución, Consola, detalle, preview) + Paleta de comandos.
  - **Ejecutar:** Analizar impacto (`preview`), Ejecutar prueba (`run-trial`), Aplicar plan (`apply`), Consola de pruebas (`console`).
  - **Herramientas:** Idioma es/en (`language`), Alto contraste (`contrast`).
  - **Ayuda:** Manual de usuario (`manual`).
- La paleta sigue recibiendo el mismo `commands[]` (se le suman `format` y `save-as`).
- Fuera de alcance (paso 21, UC-42b): atajos con letra (Alt+…) y estado activo visible en Ver.

## Criterios de aceptación

- [x] La barra de menú muestra los seis menús; abrir uno despliega sus ítems y ejecutarlos invoca el comando correspondiente (mismos que la paleta).
- [x] Navegación por teclado completa (flechas, Enter, Esc, clic afuera) con foco restaurado.
- [x] La paleta `Ctrl+Shift+P` sigue funcionando con la misma lista (más Formatear/Guardar como).
- [x] `npm test` **106/106** y build en verde; textos nuevos desde `.resx` (492 claves); menú verificado visualmente.
