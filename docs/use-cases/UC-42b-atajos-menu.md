# UC-42b — Atajos del menú y checks en Ver (paso 21)

- **ID:** UC-42b
- **Issue:** [#97](https://github.com/DamianGuidone/RewindDB/issues/97) · Cola #83 · Plan `docs/PLAN_LAYOUT_ESCRITORIO.md`
- **Rama:** `feat/menu-atajos` (desde `main`; Etapa 46)
- **Estado:** Implementado el 2026-12-08 · Mnemónicos, checks y atajos visibles verificados

## Objetivo

Comportamiento completo de menú de escritorio: **mnemónicos** (`Alt+letra`) para abrir menús y ejecutar ítems, letra subrayada visible, **checks** en el menú Ver según la visibilidad real de cada panel, y los atajos existentes mostrados como texto secundario.

## Diseño detallado

- **Mnemónicos de menú** (únicas por menú): Archivo `A`, Editar `E`, Ver `V`, Ejecutar `X` (la `E` ya es de Editar), Herramientas `H`, Ayuda `Y` (en es-AR; en inglés: File `F`, Edit `E`, View `V`, Run `R`, Tools `T`, Help `H` — se derivan de la primera letra del label localizado salvo conflicto resuelto en la definición).
- **Mnemónicos de ítem**: primera letra del label del comando dentro de su menú (sin duplicados por menú; si hay conflicto se salta a la siguiente letra libre). Se renderizan subrayados (`<u>`) sólo en modo menú visible —siempre visibles en esta fase, como las apps clásicas—.
- **Teclado:** `accessKey` nativo del navegador + handler global `Alt+letra` en `App`: con un menú abierto, `Alt+letra` ejecuta el ítem del menú abierto; sin menú abierto, abre el menú de esa letra. Convive con `Alt+1…8` existente (no colisiona: son dígitos).
- **Checks en Ver:** cada ítem de panel lleva `checked` según el estado real (layout/sidebar/bottom); `aria-checked` + marca ✓ visible. Los comandos puntuales no llevan check.
- **Atajos visibles:** texto secundario a la derecha del ítem cuando el comando tiene atajo conocido (`save` → `Ctrl+S`, `palette` → `Ctrl+Shift+P`, paneles → `Alt+n`).

## Criterios de aceptación

- [x] `Alt+letra` abre cada menú y ejecuta ítems por su mnemónico; las letras se ven subrayadas.
- [x] El menú Ver refleja con check la visibilidad real de cada panel y al alternar se actualiza.
- [x] Los atajos conocidos se muestran junto a sus ítems.
- [x] `npm test` **107/107** y build en verde; mnemónicos verificados visualmente.
