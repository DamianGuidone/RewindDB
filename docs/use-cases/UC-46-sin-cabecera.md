# UC-46 — Sin cabecera: marca al menú y herramientas a la derecha

- **ID:** UC-46
- **Issue:** [#124](https://github.com/DamianGuidone/RewindDB/issues/124) · Viene después de UC-45 (`docs/PLAN_DOCKING_VS.md`)
- **Rama:** a crear desde `main` cuando arranque (tras UC-45e)
- **Estado:** Implementada el 2026-12-09 · Verificada visualmente en navegador real

## Pedido

> «Cuando termines esto, quitemos esa cabecera: el nombre del programa lo podemos dejar al principio del Menú, y las herramientas pueden ir al final del menú del lado derecho, y quitamos la cabecera que no tiene sentido.»

## Diseño previsto (se confirma al implementar)

- **Eliminar** el `<header className="topbar">` de `App.tsx` (título `RewindDB` + `.preferences`): una fila menos de chrome, más espacio útil para el área de trabajo.
- **`MenuBar` suma dos slots**: `brand` (la marca `RewindDB` como texto al principio de la fila, antes de *Archivo* — no es un menú) y `rightSlot` (al final, alineado a la derecha con un espaciador), que recibe tal cual los controles actuales de la cabecera: paleta de comandos (`Ctrl+Shift+P`), manual integrado, selector de idioma y alto contraste. Sin cambios de comportamiento: mismas etiquetas accesibles y handlers.
- **CSS**: la fila del menú pasa a ser la primera fila visible (marca + menús a la izquierda, herramientas a la derecha); se retiran los estilos de `.topbar` que queden huérfanos.
- **Docs**: actualizar `GUI_MANUAL.md` §1/§2 y `MANUAL_USUARIO.md` §6 en la misma UC.

## Criterios de aceptación (borrador para su paso)

- [x] No existe la fila de cabecera: la primera fila es la del menú, con `RewindDB` al principio y las herramientas a la derecha.
- [x] Paleta, manual, idioma y alto contraste funcionan igual desde su nueva ubicación (mismas etiquetas accesibles; los tests existentes pasan sin cambios de nombre).
- [x] El layout de escritorio (UC-45) no se afecta: la ganancia de una fila se la queda el área de trabajo.
- [x] `npm test` **144/144** y build en verde; manuales actualizados y captura en `uc46-cabecera/`.
