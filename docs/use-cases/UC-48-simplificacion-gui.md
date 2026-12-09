# UC-48 — Simplificación GUI: panel de Trabajo claro y conexiones en diálogo separado

- **ID:** UC-48
- **Issue:** [#159](https://github.com/DamianGuidone/RewindDB/issues/159)
- **Rama:** `feat/simplificacion-gui` (desde `main`)
- **Estado:** En curso (spec previa al código)

## Objetivo (pedido del usuario)

> «Sigue siendo complicado trabajar… un usuario debe poder entender el sistema y su fin en una sola mirada, de lo contrario cierra y no intenta usarlo. […] debe ser fácil de usar incluso para alguien que no programa, como un QA que quiere probar un conjunto de cambios.»

Dos fronts concretos:

1. **Panel de trabajo práctico (como el prototipo):** el panel que presenta la **lista de todos los archivos que se están trabajando**, en su orden. Hoy eso es el panel «Plan», que no se entiende: dominan los inputs de carpetas, la jerga («Calcular plan») y columnas redundantes (Origen, «Seleccionado Sí/No») con rutas completas ilegibles.
2. **Separar cada cosa:** crear/modificar/eliminar una conexión o un perfil se abre en un **panel aparte**; el panel donde se elige la conexión activa queda liviano. Hoy la pestaña Conexión mezcla selección + formulario del motor + probar + guardar perfil como + lista de perfiles + formulario de proyecto (7 campos) + lista de proyectos en un solo scroll: mucho ruido que tapa el objetivo de la app.

El manual y las capturas se actualizan después, en **UC-49**.

## Diseño

### 1. Panel de Trabajo (ex «Plan»)

- El id interno de pestaña sigue siendo `plan` (no se toca la persistencia v2 ni el layout guardado); cambia el rótulo visible: `WbPlanTitle` pasa a **«Trabajo»** / «Work».
- `PlanPanel` se reorganiza de arriba hacia abajo en lenguaje llano:
  1. **Intro de una línea** (`WbWorkIntro`): qué es esta lista y qué se hace acá (probar/aplicar en ese orden).
  2. Carpeta de scripts (input + «Explorar», como hoy) y botón primario renombrado: **«Cargar archivos»** (`WebCalculatePlan`); estado «Cargando…» (`WebCalculating`) y conteo «{N} archivos» (`WebPlansCount`), sin la palabra «plan».
  3. La carpeta de rollbacks (opcional) pasa a un desplegable **«Carpeta de rollbacks (opcional)»** (`<details>`): ruido cero para el caso común; el árbol de carpetas se conserva dentro.
  4. **Estado vacío guiado** (`WbWorkEmpty`): antes de cargar, una línea que dice exactamente qué hacer («Elegí la carpeta y tocá «Cargar archivos»…»), en vez de un hueco vacío.
  5. Con archivos: toolbar secundaria (marcar todos / ninguno / invertir / actualizar) y resumen llano (`WbPlanStats`: «{N} archivos · {M} marcados · {C} con rollback · {S} sin rollback»).
  6. **Tabla simplificada** a 5 columnas: Orden (handle ⠿ + ↑/↓) · Incluir (checkbox) · Nº (badge) · **Archivo** (sólo el nombre; la ruta completa queda en `title` y en los `aria-label`) · Rollback (chip/borrador/generar, como hoy). Se eliminan **Origen** y **Seleccionado Sí/No** (redundantes: lo dice el checkbox y el badge). Grupos por carpeta y resaltados de UC-37 se conservan.
- Sin cambios de API ni de comportamiento: el orden manual, la selección y la generación de rollbacks siguen siendo los de UC-35/37/30. Textos nuevos/modificados en `.resx` (es/en) regenerando el JSON de la SPA.

### 2. Conexión liviana + diálogo «Gestionar conexiones»

- `ConnectionFields` se parte en dos capas dentro del mismo componente (mismo estado y mismas llamadas API, cero cambios de backend):
  - **Panel de selección (siempre visible):** título, selectores «Perfil guardado» y «Proyecto guardado», resumen de la conexión activa (motor · servidor/base) y UN botón **«Gestionar conexiones…»** (`ConnManageOpen`) que abre el diálogo. Nada de gestión inline.
  - **Diálogo modal** (`role="dialog"`, `aria-modal`, portal a `body`, patrón de `ManualDialog`: backdrop que cierra, `Esc`, botón × con foco inicial): título «Gestionar conexiones y perfiles» (`ConnManageTitle`) y adentro todo lo que hoy está inline —formulario del motor con «Probar conexión» y su resultado, «Guardar perfil como» + nota sin contraseñas, lista de perfiles guardados (Usar/Eliminar) y sección de proyectos (formulario + lista Usar/Eliminar)—. Los mensajes de error/estado viven en el diálogo, junto a la acción que los produce.
- El bloque «pruebas rápidas» de `App` (SQLite/DuckDB en memoria) **permanece en el panel de selección**: es parte de elegir/probar rápido, no de gestionar.
- La conexión activa sigue viajando igual (`connectionFromValue`); guardar un perfil nunca incluye contraseña (se resuelve en el servidor, como hasta hoy).

### 3. Fuera de alcance

- Renombrar ids internos (`plan`, rutas API `/api/plans`): el cambio es de rótulo y presentación, no de contrato.
- Manual de usuario y capturas: **UC-49** (con la GUI ya simplificada, para no recapturar dos veces).
- Tocar el paquete `db-connection-panel`: el formulario del motor se reusa tal cual dentro del diálogo.

## Criterios de aceptación

- [ ] La pestaña se llama «Trabajo» y, de una mirada, dice qué es la lista (intro), dónde vienen los archivos (carpeta) y qué botón los carga («Cargar archivos»); sin carpeta cargada hay guía explícita de qué hacer.
- [ ] La lista muestra nombre de archivo (no la ruta), Nº, checkbox y estado de rollback; sin columnas Origen ni Seleccionado; reordenar (handle/↑/↓), marcar y generar rollbacks siguen funcionando igual (tests de UC-35/37 adaptados a los rótulos nuevos).
- [ ] La pestaña Conexión muestra sólo selección (perfil/proyecto guardados, resumen activo, pruebas rápidas) y el botón «Gestionar conexiones…»; crear/editar/probar/guardar/eliminar conexiones, perfiles y proyectos ocurre **únicamente** en el diálogo modal (tests actualizados al nuevo flujo, mismas aserciones de API y de «sin contraseña»).
- [ ] `npm test` en verde, build de SPA y de API en verde, claves `.resx` en paridad (es/en) y JSON regenerado; verificación en navegador real (panel de Trabajo con la fixture demo y diálogo de conexiones abierto).
