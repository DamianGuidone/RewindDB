# UC-32 — Manual GUI guiado con pasos y capturas del sistema

- **ID:** UC-32
- **Issue:** [#70](https://github.com/DamianGuidone/RewindDB/issues/70)
- **Rama:** `feat/manual-gui-visual` (desde `main`; Etapa 33)
- **Estado:** Implementado el 2026-12-08 · Manual guiado con capturas verificado visualmente

## 0. Evaluación arquitectónica y criterio técnico

El manual integrado era correcto pero ilegible para quien abre el programa por primera vez: 13 pestañas de texto plano, sin orden de aprendizaje, sin pasos accionables y sin ninguna referencia visual de dónde está cada cosa. La mejora es de **contenido y presentación**, no de comportamiento: mismo `ManualDialog` y mismas secciones/ids (los `HelpButton` por panel siguen abriendo su sección), con:

- orden de recorrido: primera prueba → archivos → flujo → reversibilidad → seguridad → interfaz → snippets → referencia;
- por sección: texto breve, **pasos numerados**, **consejo** destacado y **captura real** del sistema donde aplica;
- navegación **Anterior/Siguiente** con progreso («2 de 13») para leerlo como un instructivo lineal;
- las capturas se toman navegando la SPA real con datos sintéticos (carpeta demo en temp + SQLite en memoria), sin datos del usuario.

## Diseño detallado

- `ManualSection` suma campos opcionales `steps?: string[]`, `tip?: string`, `image?: string`, `caption?: string`; ids y títulos existentes se conservan.
- Ilustradas con pasos + tip + captura: `first`, `files`, `flow`, `undo`, `gui`. Con pasos + tip sin captura: `security`. El resto conserva su texto.
- Imágenes en `src/RewindDB.Web/public/manual/manual-{first,files,flow,undo,gui}.png` (`/manual/...`); las mismas copias en `docs/manual/` para `GUI_MANUAL.md`.
- CSS: diálogo con scroll propio, tip como callout, figura con borde y caption, footer de navegación; tipografía ya existente (sin fuentes nuevas).
- Textos nuevos desde `.resx` (es/en): pasos, consejos, captions y navegación del manual.

## Criterios de aceptación

- [x] El manual se lee como recorrido: orden de aprendizaje, pasos numerados, consejos y Anterior/Siguiente con progreso funcionales.
- [x] Las 5 capturas del sistema real se ven en el manual (y en `GUI_MANUAL.md`), con datos sintéticos únicamente (carpeta demo en temp + SQLite en memoria; captura vía Edge headless + CDP porque el browser integrado necesita ventana visible).
- [x] Los `HelpButton` por panel siguen abriendo su sección; los textos de seguridad/reversibilidad exigidos por los tests se conservan.
- [x] `npm test` **80/80** y builds en verde; textos nuevos desde `.resx` (447 claves); diálogo verificado visualmente con captura propia.
