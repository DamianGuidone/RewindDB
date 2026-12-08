# Plan de completitud GUI — de demo a producto

Planificado el 2026-12-07 tras la publicación `v0.1.0` (UC-16). Objetivo: cada panel y componente **profesional, completo, flexible y funcional** — sin pantallas de demostración. Cada unidad es **una interacción** (spec UC → código → verificación → docs → PR → merge), en el orden de este documento.

Principios transversales (aplican a todas las unidades):

- **Control del usuario:** nada se ejecuta ni se escribe sin su acción explícita; los estados (conexión, dirty, salud) siempre visibles.
- **i18n total:** nada de textos hardcodeados en la SPA (hoy quedan: labels del paquete `db-connection-panel` y comentarios de snippets en español).
- **Accesibilidad:** foco visible, nombres accesibles, `prefers-reduced-motion`, alto contraste — se verifica en cada unidad, no al final.
- **Seguridad visible:** raíces permitidas, tokens sólo en memoria del servidor, confirmaciones antes de escribir.
- **Sin telemetría ni CDNs nuevas:** todo local.

## Estado por panel (relevamiento 2026-12-07)

| Panel / componente | Qué tiene hoy | Qué falta para profesional |
| --- | --- | --- |
| **Shell** (`App`: topbar, tabs, actividad, estado) | Tabs reales, paleta, idioma/contraste; barra de estado básica | Estado permanente y accionable (conexión actual, N seleccionados, dirty, salud API con reintento visible, motor/base); preferencias persistidas nuevas (fuente, wrap, minimap); atajos descubribles |
| **Archivos locales** | Explorador de árbol (UC-10), lista con checks, raíces visibles | Árbol carpeta+archivo navegable (hoy lista plana recursiva), recientes, filtro por nombre, crear `.sql` nuevo, refrescar sin perder selección, doble clic abre |
| **Orígenes remotos** | Conexiones UC-11, opciones por origen UC-12, materializar tipado | Carpeta de salida con el explorador de UC-10 (hoy se escribe a mano), preview de cambios antes de materializar, presets de opciones por origen |
| **Plan** | Carpetas tipadas, tabla con orden/rollback/origen, checks | Botones de explorar en ambas carpetas, rollback autodetectado visible, seleccionar todo/ninguno/invertir, estadísticas (total, seleccionados, con rollback, sin rollback), refrescar tras guardar sin perder selección |
| **Conexión** | Perfiles/proyectos CRUD (UC-09), presets `:memory:` | **Probar conexión real** (hoy el submit sólo valida en cliente): endpoint nuevo que abre y verifica sin ejecutar SQL del usuario; mostrar capacidad DDL del motor elegido; campos del paquete localizados |
| **Editor** (Monaco) | Tabs con buffer, diff, minimapa fijo, guardar Ctrl+S | Formato SQL, toggles wrap/minimap/tamaño de fuente persistidos, guardar-como (archivo nuevo), aviso/recarga ante cambio externo del archivo, completado más allá de keywords donde el motor lo permita |
| **Ejecución** (panel inferior) | Apply/rollback/undo con confirmación, toggles de commit/stop/rollback-on-failure, IA sugerida | Resultados **por script** (hoy resumen en mensajes), cancelar una ejecución en curso (token + `AbortController`), reintentar el script fallido, dry-run siempre visible cuando aplica |
| **Preview** (impacto) | Lista por sentencia con avisos | Exportar reporte (texto/CSV), explicación accionable de cada aviso (qué hacer), resumen reversible/total |
| **Consola de pruebas** | Trial con heartbeat, resultado por sentencia | TTL visible con cuenta regresiva, historial de ejecuciones de la sesión, exportar resultados CSV, re-ejecutar última sentencia |
| **Snippets** | 36 catálogos por motor (UC-08), insertar/copiar | Búsqueda/filtro, **snippets propios** del usuario (CRUD en `localStorage`), comentarios del catálogo localizables |
| **Historial** | Registro local (sucio) con repetir/limpiar | Nueva vista **journal del servidor** por conexión (qué se aplicó, cuándo, estado), filtros; columna de resultado legible (hoy muestra cantidad de mensajes) |
| **IA** | Sugerir rollback + insertar (nunca aplica) | Estado del proveedor configurado (Ollama/Gemini) antes de pedir, modelo visible con claridad, deshabilitar con explicación si no hay proveedor |
| **Manual / ayuda** | Manual integrado por pestañas (incl. tokens) | Ayuda contextual: botón `?` por panel que abre el manual en su sección; checklist de primera vez (sin servidor / primer snippet / primera prueba) |
| **Preferencias** | Idioma + alto contraste en topbar | Panel de preferencias único (editor, confirmaciones informativas, idioma, contraste), persistido |

## Cola de unidades (una por interacción, en orden)

| # | Unidad | Issue | Entrega verificable |
| --- | --- | --- | --- |
| 1 | UC-17 Shell y barra de estado | #39 | Estado permanente accionable + preferencias de editor persistidas |
| 2 | UC-18 Probar conexión real | #40 | Endpoint `connections/test` + botón en el panel + advertencia DDL por motor + campos localizados del paquete |
| 3 | UC-19 Archivos locales completo | #41 | Árbol navegable, recientes, filtro, crear `.sql`, refresco |
| 4 | UC-20 Panel Plan profesional | #42 | Exploradores, selección masiva, estadísticas, refresco post-guardado |
| 5 | UC-21 Editor profesional | #43 | Formato, toggles, guardar-como, cambios externos |
| 6 | UC-22 Ejecución profesional | #44 | Resultados por script, cancelar en curso, reintentar fallido |
| 7 | UC-23 Preview e IA completos | #45 | Exportar preview, estado del proveedor IA |
| 8 | UC-24 Consola de pruebas completa | #46 | TTL visible, historial de sesión, exportar CSV |
| 9 | UC-25 Historial y journal | #47 | Journal del servidor por conexión + filtros |
| 10 | UC-26 Orígenes completo | #48 | Explorador de salida, preview pre-materializar, presets |
| 11 | UC-27 Snippets propios | #49 | Búsqueda + CRUD local de snippets del usuario |
| 12 | UC-28 Ayuda contextual y onboarding | #50 | `?` por panel, checklist de primera vez, pasada a11y |
| 13 | UC-29 Escritorio/PWA (gate) | #51 | Decisión documentada (Tauri vs PWA vs seguir en navegador) — requiere OK del usuario |

Notas:

- **UC-29 es de decisión**: no se implementa nada sin OK explícito (misma regla que la publicación).
- Si un panel necesita endpoint nuevo (UC-18 probar conexión, UC-22 cancelar, UC-25 journal), va aditivo y con OpenAPI regenerado, siempre dentro de su propia UC.
- El repo volvió a **público** con la `v0.1.0`; los issues de esta cola quedan públicos y se cierran uno por uno al mergear su UC.
