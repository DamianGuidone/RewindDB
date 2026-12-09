# UC-47 — Theme claro adicional (Oscuro / Claro / Alto contraste)

- **ID:** UC-47
- **Issue:** [#140](https://github.com/DamianGuidone/RewindDB/issues/140)
- **Rama:** `feat/tema-claro` (desde `main`)
- **Estado:** Implementado el 2026-12-09 · Theme claro verificado en navegador real

## Objetivo

Sumar un **theme claro** real como tercera opción de apariencia: hoy sólo hay oscuro (default) y alto contraste (negro puro/amarillo, pensado para accesibilidad). El usuario pidió la opción clara para quien prefiere claro sobre oscuro.

## Diseño detallado

- **`I18nProvider`**: `theme: 'dark' | 'light' | 'high'` con `setTheme`. Persistencia nueva en `rewinddb.theme`; al iniciar, si no hay clave nueva se migra la histórica `rewinddb.contrast` (`high` → `high`, resto → `dark`). Se mantiene `highContrast` derivado (`theme === 'high'`) y `setHighContrast` compatible (`true` → `high`, `false` → `dark`) para consumidores existentes (Monaco, tests). Atributos en `<html>`: `data-theme` siempre; `data-contrast="high"` sólo cuando es `high` (los selectores `[data-contrast='high']` vigentes siguen funcionando).
- **CSS**: bloque `:root[data-theme='light']` **después** del sistema visual moderno (gana por cascada) con la paleta clara completa sobre las variables del sistema (`--bg`, `--surface*`, `--elevated`, `--border*`, `--text`, `--muted`, `--accent*`, estado) + alias legacy (`--control`, `--accent-bg`, `--danger-bg`, `--warning-bg`) y `color-scheme: light`. Como flexlayout y el panel de conexión ya consumen esas variables, el árbol y el panel se aclaran solos.
- **Monaco**: `vs-dark` (oscuro), `vs` (claro), `hc-black` (alto contraste) según `theme`.
- **UI**: el cluster de la derecha del menú reemplaza el checkbox *Alto contraste* por un select compacto **Tema** (Oscuro/Claro/Alto contraste, mismas claves `UiTheme`/`ThemeDark`/`ThemeLight`/`ThemeHigh`); el comando de paleta cicla dark → light → high.

## Criterios de aceptación

- [x] Elegir Claro aclara toda la app (chrome, árbol, paneles y Monaco `vs`) y persiste entre sesiones.
- [x] Una preferencia previa de alto contraste (`rewinddb.contrast=high`) se migra a `high` sin perderla; el default sigue siendo oscuro.
- [x] `npm test` **145/145** y build en verde; captura del theme claro en `uc47-tema/claro.png`.
