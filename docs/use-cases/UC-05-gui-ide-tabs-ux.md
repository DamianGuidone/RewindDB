# UC-05 — GUI tipo IDE por tabs, diseño moderno y manual autónomo

- **ID:** UC-05
- **Issue:** [#24](https://github.com/DamianGuidone/RewindDB/issues/24)
- **Rama:** `feat/gui-ide-tabs` (desde `main` post-merge PR #23)
- **Estado:** Implementado el 2026-12-07 · Fases 5.1–5.3 completadas

## 0. Evaluación arquitectónica y criterio técnico

Se mantiene **React + Vite + TypeScript** en el frontend y **Clean Architecture + Hexagonal** en el backend. No se propone cambiar el backend, la API ni los casos de uso: las capacidades necesarias ya existen (listado local, selección, guardado, preview/apply/rollback/undo, trial con TTL, IA revisable e historial).

Conclusión:

- **Ventaja de mantener la arquitectura:** menor riesgo; el problema es de presentación/estado local.
- **Trade-off:** las tabs y documentos múltiples son estado de presentación en `App`/hooks; no requieren librerías nuevas.
- **Descartado:** microservicios, CQRS con buses o un framework UI completo. Sería sobreingeniería para una herramienta local I/O-bound.

## Objetivo

Convertir `src/RewindDB.Web` en la mejor herramienta posible para probar SQL contra cualquiera de los nueve motores: simple para un usuario nuevo, cómoda y rápida para un desarrollador acostumbrado a VS Code/Windows 11, con seguridad y reversibilidad siempre visibles.

## Actores

- Desarrollador que prueba scripts contra un motor local/remoto.
- Usuario nuevo que necesita ejecutar su primera consulta sin configurar un servidor.
- Servicio `RewindDB.Api`.
- Motores SQLite/DuckDB en memoria y motores configurados por perfil.

## Precondiciones

- `main` post-merge de UC-03/UC-04; `gh` operativo.
- Catálogo `/api/engines`, `/api/profiles` y `/api/projects` disponible.
- Endpoint de listados y guardado (UC-04) operativo.
- Textos `.resx` como fuente única de i18n.

## Hallazgos que motivan el cambio

| # | Hallazgo | Impacto |
| --- | --- | --- |
| 1 | La barra lateral apila cinco paneles colapsables; el usuario debe scrollear y pierde el contexto. | Tabs por vista son más cómodos y predecibles. |
| 2 | La barra de actividad sólo enfoca/desplaza; no cambia de vista. | No se siente como un IDE. |
| 3 | Las tabs inferiores están hardcodeadas (`aria-selected` fijo) y ambos paneles se renderizan apilados. | Falsa affordance y exceso de altura. |
| 4 | El editor permite un solo documento y sin selección muestra sólo un hint. | Difícil comparar scripts y hacer una primera prueba. |
| 5 | Los estilos modernos son overrides agregados al final sobre CSS legacy. | Superficies/foco/tipografía inconsistentes. |
| 6 | El manual integrado es un resumen; la documentación extensa vive fuera de la app. | El usuario no aprende de forma autónoma dentro de la herramienta. |
| 7 | Sin conexión configurada, la consola de pruebas no ofrece una salida obvia. | Fricción para probar SQLite/DuckDB `:memory:` u otro motor rápido. |

## Flujo principal

1. El usuario abre la GUI y ve un shell tipo IDE: actividad, vista lateral activa, editor y panel inferior.
2. La barra de actividad o las tabs de la barra lateral cambian la vista visible sin perder estado (archivos, orígenes, plan, conexión o historial).
3. En *Archivos locales* lista una carpeta permitida, marca scripts y usa la selección.
4. En *Plan* verifica orden y selección; al abrir un script se crea una **tab de documento** con buffer propio y estado dirty.
5. En el editor edita, guarda con `Ctrl+S` y puede comparar contra el rollback; no pierde borradores al cambiar de tab.
6. Si todavía no tiene scripts, el editor muestra un **scratch** ejecutable en trial (por ejemplo `SELECT 1;`) sin necesidad de un archivo.
7. En el panel inferior, las tabs **Ejecución** y **Consola SQL** alternan sin remontar el trial; la consola muestra filas/errores y exige confirmar o descartar.
8. Antes de aplicar hay resumen, preview y confirmación; rollback/undo quedan visibles como salida segura.
9. El manual integrado ofrece guías por tarea y enlaza la documentación completa.

## Flujos alternativos y excepciones

- **Cambiar de vista/tab:** se conserva el estado local (listados, buffers y trial) aunque el contenido no sea visible.
- **Cerrar una tab con cambios sin guardar:** se pide confirmación; si cancela, el buffer permanece.
- **Sin conexión:** la consola sugiere presets rápidos SQLite/DuckDB `:memory:` y el perfil guardado; nunca envía credenciales.
- **Ruta fuera de raíces:** el panel de archivos muestra raíces permitidas y el error; no se lee nada.
- **Trial expirado:** la consola vuelve a estado vacío con aviso de reversión.
- **Pantalla angosta:** la barra lateral se apila sobre el editor y las tabs conservan labels/tooltips.

## Postcondiciones

- La navegación por tabs es accesible con teclado y lectores de pantalla (`tablist`, `tabpanel`, `aria-selected`, foco visible).
- Cambiar de vista o de documento no pierde buffers, listados ni trials abiertos.
- Ninguna acción destructiva se ejecuta sin confirmación.
- El manual integrado permite completar una primera prueba sin salir de la app.

## Reglas de negocio

- `selectedPaths` sigue siendo la única fuente de scripts a ejecutar.
- El trial se descarta por defecto; confirmar es explícito.
- Guardar nunca es automático: el usuario decide cuándo escribir en disco.
- Sin secretos en el navegador ni en `localStorage`.
- Todos los textos nuevos salen de los `.resx` (es-AR/en) con paridad verificada.

## Diseño detallado

### 5.1 Shell por tabs

- `SideViewId = 'files' | 'sources' | 'plan' | 'connection' | 'history'`.
- La barra de actividad activa la vista y abre la barra lateral; también hay una `tablist` visible en la cabecera de la barra lateral con icono + etiqueta.
- Las vistas inactivas permanecen montadas pero ocultas (`hidden`) para conservar estado; el contenido visible es sólo la activa.
- `BottomTab = 'execution' | 'trial'`: tabs reales con `aria-selected`; ambas superficies permanecen montadas para no perder el trial.
- Editor y ejecución dejan de ser *paneles colapsables apilados*: editor siempre central y panel inferior con tabs.

### 5.2 Documentos y primera prueba

- Estado local de documentos abiertos: `path`, buffer, borrador de rollback y `dirty`.
- El scratch inicial es editable y ejecutable en trial aunque no exista archivo.
- Presets rápidos en la consola/conexión para SQLite y DuckDB `:memory:` cuando no hay conexión configurada.
- Cierre de documento con cambios: confirmación; el indicador dirty es visible en la tab.

### 5.3 Sistema de diseño y manual

- Tokens Fluent-inspirados consolidados en variables CSS: superficies en capas, borde suave, acento, foco con halo, radios, densidad compacta y microinteracciones discretas.
- Compatibilidad con `[data-contrast='high']` sin blur ni sombras decorativas.
- Manual integrado por tareas: primera prueba, archivos locales, plan/editor, ejecución segura, consola SQL, orígenes/motores, configuración y errores frecuentes.
- La documentación externa (`docs/GUI_MANUAL.md`, `docs/MANUAL_USUARIO.md`) se actualiza en la misma unidad.

### Diagrama de secuencia

```mermaid
sequenceDiagram
    actor U as Usuario
    participant Shell as Shell IDE (tabs)
    participant Side as Vista lateral
    participant Ed as Editor
    participant API as RewindDB.Api
    participant Trial as Consola SQL

    U->>Shell: elegir vista (actividad/tab)
    Shell->>Side: activar Files/Sources/Plan/Connection/History
    U->>Side: listar carpeta y usar selección
    Side->>API: GET /api/scripts/list?folder=…
    API-->>Side: scripts + rollbacks + raíces
    U->>Side: abrir script
    Side-->>Ed: crear/activar tab de documento
    U->>Ed: editar y Ctrl+S
    Ed->>API: PUT /api/scripts/content
    U->>Shell: cambiar tab inferior a Consola SQL
    Shell->>Trial: mostrar consola (estado conservado)
    Trial->>API: POST /api/trials y execute
    API-->>Trial: filas/errores
    U->>Trial: descartar o confirmar
    Trial->>API: POST /rollback o /commit
    U->>Shell: abrir manual
    Shell-->>U: guía por tarea (seguridad y reversibilidad)
```

## Fases

1. [x] **5.1 — Tabs del shell:** vistas laterales y panel inferior por tabs reales; actividad como selector de vista; estado conservado (vistas ocultas montadas) y accesible con `tablist/tab/tabpanel`.
2. [x] **5.2 — Documentos y primera prueba:** tabs de editor con buffers por ruta, scratch ejecutable (`SELECT 1;`), cierre con confirmación si hay cambios y presets SQLite/DuckDB `:memory:` en Conexión.
3. [x] **5.3 — Diseño y manual:** capa UC-05 sobre el sistema visual (tabs, foco, superficies), manual integrado con pestañas de primera prueba/archivos/motores y guías externas sincronizadas.

## Criterios de aceptación

- [x] `npm test` **22/22** y `npm run build` OK; `dotnet build` 0/0 y `dotnet test` **62/62**.
- [x] Smoke HTTP: SPA con bundle nuevo 200, health ok (9 motores), 404 API y fallback 200; listado/guardado ya verificados en UC-04.
- [x] Cambiar de vista/tab no pierde listados, buffers ni trials abiertos (vistas ocultas montadas; buffer por ruta).
- [x] Una primera prueba SQL puede ejecutarse sin archivo y sin servidor: Borrador SQL + preset SQLite/DuckDB `:memory:`.
- [x] Manual integrado (11 pestañas) y externo (`GUI_MANUAL.md`, 15 secciones) explican cada panel y acción importante.
