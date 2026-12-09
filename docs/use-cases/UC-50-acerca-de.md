# UC-50 — Pantalla «Acerca de RewindDB» con copyright y licencia MIT

- **ID:** UC-50
- **Issue:** [#163](https://github.com/DamianGuidone/RewindDB/issues/163)
- **Rama:** `feat/acerca-de` (desde `main`)
- **Estado:** Implementado el 2026-12-09 · Diálogo verificado en navegador real (tests + captura)

## Objetivo (consulta del usuario)

> «La licencia MIT obliga a que me nombren en una versión modificada… ¿eso queda especificado en algún lado? ¿Podemos crear una pantalla de Acerca del producto?»

Hoy la obligación está sólo en el archivo `LICENSE` del repo (`LICENSE:12-13`: incluir el aviso de copyright y el de permiso en todas las copias o porciones sustanciales). En la GUI no hay nada visible: quien distribuye una versión modificada desde la app no ve el aviso.

## Diseño

- Diálogo modal **«Acerca de RewindDB»** con el mismo patrón que el manual integrado (backdrop que cierra, `Esc`, botón × con foco inicial, `role="dialog"` + `aria-modal`):
  - Marca **RewindDB** y propósito en una línea (probar y aplicar cambios SQL con rollback; también para quien no programa).
  - `Copyright (c) 2026 Damián Guidone` (mismo titular y año que `LICENSE`).
  - **Licencia MIT** resumida en lenguaje llano: permite usar, copiar, modificar y distribuir —incluso vender— esta versión y las modificadas, **con la obligación de incluir el aviso de copyright y el aviso de permiso** en las copias o porciones sustanciales; sin garantías.
  - Botón **Cerrar**.
- Accesos (misma fuente `Command[]` que menú y paleta):
  - Menú **Ayuda → Acerca de RewindDB**.
  - Paleta de comandos (`Ctrl+Shift+P`): «Acerca de RewindDB».
- Textos nuevos en `.resx` (es/en), regenerando el JSON de la SPA. Componente nuevo `AboutDialog.tsx`; `App` suma el estado `aboutOpen` y el comando `about`. Sin cambios de API, layout ni persistencia.

## Criterios de aceptación

- [x] Ayuda → *Acerca de RewindDB* y la paleta abren el diálogo; `Esc`, × y el fondo lo cierran y el foco vuelve donde corresponde.
- [x] El diálogo muestra marca, propósito, `Copyright (c) 2026 Damián Guidone` y el resumen MIT con la condición de atribución («incluir el aviso de copyright y este aviso de permiso en todas las copias o porciones sustanciales») y la aclaración sin garantías.
- [x] `npm test` en verde (test del diálogo + integración del comando en `App`), build en verde, paridad `.resx` es/en y verificación en navegador real.
