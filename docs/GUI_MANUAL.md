# Manual de la GUI tipo IDE (RewindDB Web)

Esta GUI es una herramienta de trabajo para desarrolladores con aspecto de **app de escritorio**: barra de tareas superior personalizable, menú principal, **siete zonas de anclaje** para los paneles (arrastrables con vista previa), pestañas movibles entre grupos, ventanas flotantes internas con foco/z-order y presets de layout — todo persistido entre sesiones —, y **nunca ejecuta nada sin confirmación**. El manual completo del sistema está en [`MANUAL_USUARIO.md`](MANUAL_USUARIO.md); aquí se explica pantalla por pantalla.

> Las capturas muestran el contenido de cada panel; la distribución por defecto de las zonas es la de la sección 1 (y puede diferir si personalizaste el layout).

> Dentro de la app: icono de libro en la cabecera, último icono de la barra de actividad o `Ctrl+Shift+P` → *Manual de usuario*.

---

## 1. Estructura de la ventana

```
┌──────────────────────────────────────────────────────────────────┐
│ RewindDB Archivo Editar Ver Ejecutar Herramientas Ayuda  [⚙ es][◐]│  menú principal (marca + herramientas)
├──────────────────────────────────────────────────────────────────┤
│ [Archivos][Trabajo][…] Personalizar                               │  barra de tareas (personalizable)
├─┬────────────┬────────────┬──────────────────┬────────────┬───────┤
│A│ Izquierda  │ Izquierda- │ Centro:          │ Derecha-   │ Dere- │
│c│ (explorador│ medio      │ editor (Monaco)  │ medio      │ cha   │
│t│  por tabs) │ (detalle)  ├──────────────────┤ (Preview/  │(Trabajo)│
│ │            │            │ Abajo-medio      │  IA)       │       │
│ │            │            │ (Consola SQL)    │            │       │
│ │            │            ├──────────────────┤            │       │
│ │            │            │ Abajo (Ejecución)│            │       │
├─┴────────────┴────────────┴──────────────────┴────────────┴───────┤
│ [escudo] servicio · motor · base · selección · guardado           │  barra de estado
└──────────────────────────────────────────────────────────────────┘
```

### 1.1 Barra de actividad (izquierda)

Iconos con tooltip y `aria-label` (no números):

| Icono | Abre / enfoca | Tooltip |
| --- | --- | --- |
| Carpeta | Panel *Archivos locales* | Archivos locales |
| Rama | *Orígenes remotos* | Orígenes remotos |
| Lista | *Trabajo* | Trabajo |
| `</>` | *Snippets* | Snippets |
| Base de datos | *Conexión* | Conexión |
| Corchetes | *Editor* | Editor |
| Play | *Ejecución* | Ejecución |
| Matraz | *Prueba* | Prueba |
| Reloj | *Historial* | Historial |
| Libro (abajo) | Manual integrado | Manual de usuario |

El primer icono (‹/›) muestra u oculta el panel del explorador. Cada icono activa su panel **en el grupo/zona donde esté anclado ahora** (podés haber movido una pestaña al grupo inferior: el icono la activa ahí y abre su contenedor). *Editor* enfoca el área central.

`Alt+1…8` activa la vista/panel correspondiente y lo expande si estaba oculto.

### 1.2 Árbol de pestañas, bordes y ventanas flotantes

El área de trabajo es un **árbol de grupos de pestañas** (flexlayout) con splits arrastrables y **persistencia completa** en `rewinddb.layout.v2`: cada panel es una pestaña (Archivos, Orígenes, Snippets, Conexión, Historial, Detalle, Editor, Preview, IA, Consola, Ejecución, Trabajo) y puede vivir en cualquier grupo.

- **Distribución por defecto**: explorador a la izquierda, editor al centro (Ejecución y Consola debajo), Trabajo a la derecha. Detalle, Preview/IA y Consola nacen cerradas y se abren desde la barra de tareas, el menú Ver o solas al ejecutar la acción desde el editor.
- **Mover pestañas**: arrastrá la pestaña — al **centro** de un grupo queda como tab; a un **borde** parte el área y crea un grupo nuevo (las guías en rectángulo anticipan el resultado). Reordenar dentro del grupo es el mismo gesto. El contenido conserva su estado (los datos viven en la app).
- **Bordes colapsables**: clic derecho en una pestaña → *Mover al borde …* la deja como tira plegada en ese borde; desde la tira podés desplegarla con un clic o arrastrarla de vuelta a un grupo. (Arrastrar al borde de la ventana crea un grupo nuevo entero, no la tira.)
- **Ventanas flotantes**: botón flotar del header del grupo o *Desanclar* en el menú contextual desanclan la pestaña como ventana interna; se mueve por su header, se redimensiona por la esquina inferior derecha y queda dentro del área. Al tocarla pasa al frente. **Doble clic en su header**, arrastrarla a un grupo o *Anclar panel* en su menú la devuelve como pestaña. Los presets de layout anclan todo.
- **Alternar paneles**: barra de actividad, barra de tareas y menú Ver abren/cierran/activan la pestaña de cada panel (los checks de Ver reflejan la presencia real en el árbol).

### 1.3 Barra de estado

Muestra, de izquierda a derecha: escudo (seguridad), estado del servicio, motor, base, `X de Y seleccionados` y si hay cambios sin guardar. El escudo abre el manual; su tooltip recuerda: rutas permitidas, sin passwords en el navegador, IA sólo sugiere y confirmación explícita.

### 1.4 Barra de tareas superior y menú principal

- **Barra de tareas** (debajo del menú): accesos icono+etiqueta a cada panel (muestran/ocultan con un clic, con estado activo) y a comandos frecuentes (paleta, manual). Con **Personalizar** podés agregar accesos desde el catálogo, quitarlos (×), moverlos (‹/› o arrastrando) y aplicar los presets de barra **Mínima / Trabajo / Completa** o restablecerla. Quitar/agregar un acceso no toca su panel: al volver, está exactamente como estaba.
- **Menú principal**: Archivo · Editar · Ver · Ejecutar · Herramientas · Ayuda, invocando **los mismos comandos** que la paleta `Ctrl+Shift+P` (una sola fuente de acciones). Navegación completa por teclado: `Alt+letra` abre cada menú o ejecuta su ítem homónimo (la letra va subrayada), flechas se mueven dentro/entre menús, `Enter` ejecuta, `Esc` cierra y devuelve el foco. **Ver** muestra checks con la visibilidad real de cada panel, los atajos (`Ctrl+S`, `Ctrl+Shift+P`, `Alt+1…8`), los presets de layout (**Secuencia / Escritura / Ejecución**) y **Restablecer layout** (con confirmación).

---

## 2. Primera fila: menú y herramientas (sin cabecera)

No hay fila de cabecera separada (UC-46): la primera fila es la del **menú principal**, con la marca `RewindDB` al principio y las herramientas al final derecho. Debajo corre la barra de tareas (sección 1.4).

| Control (extremo derecho) | Función |
| --- | --- |
| Icono `>_` | Paleta de comandos (`Ctrl+Shift+P`) |
| Icono libro | Manual de usuario integrado |
| Idioma | Cambia es-AR / en al instante; también envía la cultura a la API |
| Alto contraste | Persistente; aplica a la SPA, al panel de conexión y a Monaco (`hc-black`) |

No hay tagline ni badge: es una herramienta, no una landing. La marca sí es el `h1` de la página (encabezado accesible).

---

## 3. Panel *Archivos locales*

Origen preferido cuando los `.sql` están en tu máquina.

![Archivos locales: listar una carpeta permitida y elegir los scripts](manual/manual-files.png)

1. Al abrir el panel se ven las **raíces permitidas** y la carpeta persistida del workspace (con su listado automático, si hay). Para elegir sin escribir, pulsá **Explorar**: se despliega un árbol (tipo VS Code) desde las raíces permitidas; expandí con `▸` y hacé clic en una carpeta para cargarla y listar sus `.sql`. También podés escribirla en **Carpeta local** y pulsar **Listar archivos**.
2. La API devuelve:
   - la **ruta canónica** (resuelta),
   - las **raíces permitidas** (`RewindDB:AllowedRoots`),
   - la tabla de scripts con `path`, nombre, rollback detectado (`*_VOLVER.sql`), orden y casilla de inclusión.
3. Marcá o desmarcá scripts con las casillas. El contador muestra *N de M seleccionados*.
4. Pulsá **Usar selección**: se fijan la carpeta y las rutas elegidas. El plan, preview y apply usarán sólo esas rutas.

**Importante:** el navegador no lee tu disco: todo pasa por la API local (`GET /api/scripts/browse` / `list`), validado contra las raíces permitidas. Sin configuración, las raíces son las **unidades locales de esta máquina** (la API corre acá, en `localhost`), así que podés recorrer cualquier carpeta. Si definís `RewindDB__AllowedRoots__0`, el acceso se restringe a esas raíces (fuera de ellas verás el error `400` con la lista permitida). No expongas la API fuera de `localhost` sin restringir `AllowedRoots`.

Si la carpeta no tiene `.sql`, el panel lo indica y el botón *Usar selección* queda deshabilitado.

---

## 4. Panel *Orígenes remotos*

Para traer cambios de Azure DevOps, GitHub o GitLab.

**Conexiones (login por servicio):** arriba del todo, la sección *Conexiones* muestra el estado de cada servicio —*Configurado por entorno*, *Configurado en esta sesión* o *Sin configurar*— sin mostrar nunca el secreto. Pegá el token (PAT) en el campo password (en Azure sumá la *Organización*; en GitLab, el *Host*) y pulsá **Probar conexión**: se valida contra el servicio y, si es válido, queda activo sólo en la memoria del servidor (no se guarda en disco ni vuelve al navegador). Con **Quitar de la sesión** se borra y vuelve a valer el entorno, si existe. *Git local* no se loguea: su botón prueba que la *Ruta* de Opciones sea un repositorio válido. **Cómo obtener cada token:** botón *¿Cómo obtengo el token?* en esta misma sección (abre el manual integrado en *Tokens de conexión*) y detalle completo en §8.1 del `MANUAL_USUARIO.md`.

1. Elegí el origen del desplegable.
2. Completá sólo las opciones que correspondan: `owner`, `repository`, `baseRef`, `project`, `host`, `path`, `organization`.
3. **Buscar cambios** lista conjuntos (shelvesets, ramas, PR/MR) con nombre y origen.
4. Seleccioná un conjunto con el radio button.
5. Indicá la **carpeta de salida** (dentro de las raíces permitidas) y pulsá **Materializar**.
6. La SPA fija esa carpeta como origen de scripts.

Las opciones del formulario son públicas (sin secretos). El token se carga sólo en la sección *Conexiones*, viaja una vez a la API local, se valida y queda en memoria del servidor hasta quitarlo o reiniciar; también siguen funcionando las variables de entorno. Cada script conserva su origen en los datos; la lista del panel **Trabajo** muestra el nombre del archivo.

---

## 5. Panel *Trabajo* — la lista de archivos en curso

La idea en una mirada: **estos son los archivos que vas a probar o aplicar, en este orden**. El panel lo dice en su primera línea y la lista ocupa el resto.

1. Confirmá **Carpeta de scripts**. La **Carpeta de rollbacks** es opcional (los rollback en disco se emparejan solos) y vive colapsada bajo *Carpeta de rollbacks (opcional)*: la mayoría de las veces no hace falta tocarla.
2. Pulsá **Cargar archivos**. Sin nada cargado, el panel muestra una guía de un paso sobre el área vacía.
3. La tabla muestra, en este orden: arrastre (⠿) y ↑/↓ para reordenar, casilla de inclusión (**Incluir**), número, **nombre del archivo** y estado del **Rollback**. Cada carpeta encabeza su grupo de filas; la ruta completa se ve en el `title` al pasar el mouse sobre el nombre.
4. Podés desmarcar scripts directamente aquí: se recalcula la selección sin volver al origen.
5. Pulsá el **nombre de un archivo** para cargarlo en el editor.
6. **Rollbacks faltantes:** la columna *Rollback* muestra el estado por archivo. En los que no tienen, **Generar** crea el borrador desde la definición vigente en la BD (sin IA); **Generar rollbacks faltantes (n)** lo hace para todos los seleccionados y **Guardar generados (n)** persiste los `*_VOLVER.sql` —nada se escribe hasta ese clic—. Los borradores se revisan en la **vista Rollback** del editor.

![Panel Trabajo con los archivos en orden y su estado de rollback](manual/manual-flow.png)

**El panel de trabajo:** *Trabajo* vive por defecto en el **grupo de la derecha** (redimensionable): se despliega con el botón *Trabajo* de la barra de actividad o su acceso de la barra de tareas. Podés arrastrar su pestaña a otro grupo/borde o desanclarla como ventana flotante (sección 1.2). La secuencia se agrupa por carpeta, se reordena **arrastrando el handle (⠿)** de cada fila —con línea de inserción— o con ↑/↓, y el orden se respeta al ejecutar. Resaltados: badge de número relleno si el script va a ejecutarse, fila con barra si está abierta en el editor, y chips «con rollback» / «sin rollback» / «borrador listo».

El orden lo decide `BuildExecutionPlan` (alfabético con prefijos numéricos); las casillas deciden **qué se ejecuta**.

---

## 6. Panel *Conexión* (sólo selección) y diálogo *Gestionar conexiones*

Seleccionar rápido y gestionar aparte: el panel muestra **sólo la conexión activa** —selectores de **Perfil guardado** y **Proyecto guardado**, el resumen *motor · servidor/base* y las pruebas rápidas—. Todo lo demás (crear, probar, guardar, modificar o eliminar) vive en el diálogo **Gestionar conexiones y perfiles**, que se abre con el botón **Gestionar conexiones…** y se cierra con `Esc`, el botón × o el fondo.

![Diálogo Gestionar conexiones y perfiles: formulario del motor y guardado de perfiles](manual/manual-connections.png)

Adentro del diálogo:

- **Formulario de conexión** (paquete reutilizable, en dos columnas con el botón de envío a ancho completo): motor, servidor, base, usuario opcional y timeouts; **Probar conexión** muestra el detalle y si el DDL es reversible.
- **Guardar un perfil:** completá la conexión, escribí un nombre en *Guardar perfil como* y pulsá **Guardar perfil**. Queda en la lista de **Perfiles guardados** (motor, servidor/base y usuario), con **Usar** y **Eliminar**. Se persiste en `%AppData%\RewindDB\profiles.json`.
- **Crear un proyecto:** en el mismo diálogo completá *Nombre del proyecto*, *Perfil de conexión* (precarga la base del perfil), *Base de datos*, *Proyecto habilitado* y las carpetas de scripts/rollback/logs; pulsá **Guardar proyecto**. **Usar** precarga las carpetas en el panel *Trabajo* y deja el borrador listo para editar; **Eliminar** lo quita de la lista. Se persiste en `%AppData%\RewindDB\projects.json`.
- **Nunca aparece un campo de password.** La autenticación con usuario resuelve la clave desde `REWINDDB_DB_PASSWORD` en el servidor.
- El motor elegido gobierna el resaltado SQL de Monaco y las advertencias de DDL no reversible.
- **Primera prueba rápida** (en el panel, no en el diálogo): los botones **SQLite en memoria** y **DuckDB en memoria** configuran `:memory:` sin servidor. Son ideales para aprender y probar SQL sin tocar datos reales.

---

### Snippets por motor

La vista **Snippets** muestra cuatro fragmentos del motor activo: versión/conexión, tablas, columnas y un ejemplo completo *crear + insertar + consultar* con su rollback (`DROP`). **Insertar** agrega el SQL al documento actual o al Borrador sin sobrescribir lo que escribiste y sin ejecutar nada; **Copiar** lo deja en el portapapeles. Si todavía no elegiste motor, el panel te lleva a *Conexión* (o a los presets SQLite/DuckDB `:memory:`). Después de insertar, ejecutalo con **Ejecutar prueba** del editor.

---

## 7. Editor por documentos (tabs)

![La ventana principal: barra de actividad, panel lateral, editor y barra de estado](manual/manual-gui.png)

- Cada script abierto desde el panel *Trabajo* tiene su **tab** con buffer propio: si editás y cambiás de tab, el borrador se conserva, con un punto ámbar de cambios sin guardar.
- Cerrá una tab con `×`. Si hay cambios sin guardar, se pide confirmación; si cancelás, el borrador permanece.
- **Vista Script | Rollback:** el mismo editor edita el script o su `*_VOLVER.sql` (borrador o archivo). Ahí revisás lo generado desde la BD o desde la selección antes de guardar.
- **Comparar** tiene tres modos: *Editor*, *Diff vs rollback* y *Diff vs BD*. **Comparar vs BD** trae la definición vigente del objeto (SP/función/vista/trigger) desde la base: izquierda = BD, derecha = archivo; si el objeto es nuevo lo dice, y **Usar original como rollback** deja la definición como borrador. Motores soportados: SQL Server, PostgreSQL/Cockroach, MySQL/MariaDB y SQLite (resto: la IA/manual).
- **Ejecutar selección** (con texto marcado) corre sólo ese fragmento en la Consola de pruebas (transacción reversible); **Rollback con selección** crea el borrador con el fragmento o lo agrega al existente. Patrón recuperado de la versión simplificada `ApplyDB.py`.
- El resaltado usa las palabras clave del motor (`EngineDto.keywords`).
- Editá y pulsá **Guardar** o `Ctrl+S`: `PUT /api/scripts/content` escribe el archivo permitido.
- Si hay cambios sin guardar, la barra de estado y el panel de ejecución lo advierten. **Apply ejecuta el archivo en disco, no el borrador**: guardá primero.
- **Guardar rollback** persiste el borrador (generado, desde selección o sugerencia IA) con `PUT /api/scripts/rollback`.
- **Barra de acciones del editor (siempre visible):** *Analizar impacto* muestra el reporte en la tab Ejecución; *Ejecutar prueba* abre la transacción si falta, ejecuta el SQL actual y muestra filas/errores en la Consola SQL; *Aplicar plan…* abre la confirmación existente (nunca escribe solo). Si falta conexión o carpeta, la acción abre la vista correcta y lo explica con tooltip.
- ¿Recién empezás? La tab **Borrador SQL** trae `SELECT 1;` listo para ejecutar en la consola de pruebas sin crear ningún archivo.

---

## 8. Panel *Ejecución*

Es la pestaña del **grupo inferior central** (por defecto abierta). Como toda pestaña, podés arrastrarla a otro grupo/borde o flotarla (sección 1.2).

![Ejecución: aplicar, revertir (rollback) o deshacer (undo), siempre con confirmación](manual/manual-undo.png)

### 8.1 Resumen

Antes de confirmar se muestra: cantidad de scripts, motor, base, modo dry-run y opciones (commit por script, detener ante error, revertir si falla).

### 8.2 Acciones

| Acción | Qué hace | Confirmación |
| --- | --- | --- |
| **Analizar impacto** | Clasifica sentencias, estima filas y lista avisos. No escribe. | No |
| **Aplicar plan…** | Ejecuta los scripts seleccionados | Sí, botón *Confirmar apply* |
| **Ejecutar rollback…** | Ejecuta los `_VOLVER.sql` en orden inverso | Sí |
| **Deshacer…** | Deshace un script por clave de journal | Sí |
| **Sugerir rollback** | Muestra SQL de IA como texto | Nunca aplica |

Los mensajes del reporter aparecen en el panel de resultados. Cada ejecución se agrega al historial.

---

## 9. Panel *Prueba* (consola SQL)

Es una pestaña del grupo inferior central (nace cerrada: se abre desde la barra de tareas, el comando *Consola de pruebas* o sola al ejecutar una prueba/selección desde el editor).

1. Asegurate de tener un motor y una base en *Conexión* (o un preset **SQLite/DuckDB en memoria**) y SQL en el editor: un script abierto o el **Borrador SQL**.
2. Pulsá **Probar (abrir transacción)**: la API devuelve un id de trial.
3. Pulsá **Ejecutar sentencias**: se ejecuta el SQL del editor dentro de la transacción; se muestran sentencia, tiempo, error y filas.
4. **Resultados estilo SSMS:** cada consulta de lectura muestra su grilla con nombres de columna reales, numeración, `NULL` atenuado y botones para copiar como TSV/CSV.
5. **Ver plan** (en consultas de lectura) calcula el plan de ejecución **sin ejecutar** la sentencia: árbol JSON en PostgreSQL/MySQL/DuckDB, XML en SQL Server y texto en SQLite (otros motores avisan que no está soportado).
6. **Depuración por pasos:** *Iniciar depuración* abre la transacción y pausa en la primera sentencia; marcá breakpoints con el círculo de cada sentencia, avanzá con **Paso**, seguí hasta el próximo breakpoint con **Continuar** y cerrá con **Detener y descartar** (rollback) o **Confirmar**. La línea actual se resalta en el editor. El paso es por sentencia: dentro de un SP el cuerpo se ejecuta atómico.
7. Elegí:
   - **Confirmar** para hacer permanente,
   - **Descartar** para revertir.
8. Mientras la pestaña está visible, la SPA envía heartbeat cada 60 s. Si hay inactividad, el servidor revierte y la GUI avisa con un mensaje y cierra el modo prueba.

![Consola de pruebas con la grilla de resultados sobre SQLite en memoria](manual/manual-first.png)

Regla: **por defecto toda prueba se descarta**. Nunca se toca nada que no quieras confirmar.

---

## 10. Panel *Historial*

Vista por defecto del grupo explorador (izquierda); como toda pestaña, puede arrastrarse a otro grupo o borde (sección 1.2).

- Cada ejecución queda registrada en `localStorage` (`rewinddb.history`, máximo 50 entradas): hora, motor/base, cantidad de scripts, éxito/errores y mensajes.
- **Repetir** restaura motor, base, carpetas y selección de esa ejecución y enfoca el plan.
- **Limpiar historial** borra los registros locales.
- El historial **no guarda contraseñas ni tokens**.

---

## 11. Paleta de comandos

`Ctrl+Shift+P` abre un cuadro de búsqueda. Podés ejecutar: manual, archivos, calcular plan, guardar, analizar impacto, aplicar, consola de pruebas, historial, cambiar idioma y alto contraste, formatear SQL, guardar como, los **presets de layout** y **restablecer layout**. `Enter` ejecuta el primer resultado; `Esc` cierra. El menú principal (sección 1.4) invoca exactamente estos mismos comandos.

---

## 12. Seguridad: qué podés esperar

| Garantía | Cómo se ve en la GUI |
| --- | --- |
| Rutas validadas | El panel muestra raíces permitidas; fuera de raíz hay error 400 |
| Sin secretos | No hay campos de password ni tokens |
| IA revisable | Sugerencia en texto; se guarda sólo si pulsás *Guardar rollback* |
| Confirmación | Segundo clic para apply/rollback/undo y commit de trial |
| Reversibilidad | Descartar, TTL, rollback, undo y repetir desde el historial |
| Trazabilidad | Origen visible en el plan y mensajes del reporter en resultados |

---

## 13. Atajos

| Atajo | Acción |
| --- | --- |
| `Ctrl+S` | Guardar script (o rollback si hay borrador) |
| `Ctrl+Shift+P` | Paleta de comandos |
| `Alt+1…8` | Saltar al panel |
| `Alt+letra` | Menús: abrirlos o ejecutar el ítem del mismo mnemónico |
| `Ctrl+Supr` | Cerrar la pestaña enfocada |
| `Esc` | Cerrar diálogos, menús y el menú contextual de pestaña |
| Flechas en separador | Redimensionar |

---

## 14. Solución de problemas en la GUI

| Síntoma | Solución |
| --- | --- |
| `Ruta fuera de raíces permitidas` | Configurar `RewindDB__AllowedRoots__0` o usar una carpeta dentro de las mostradas |
| *Usar selección* deshabilitado | Esperar a que termine el listado y marcar al menos un script |
| *Cargar archivos* deshabilitado | Falta la carpeta de scripts; usar *Archivos locales* o un proyecto guardado (desde *Gestionar conexiones…*) |
| El editor muestra el archivo original tras editar | Guardar con `Ctrl+S` antes de aplicar |
| La prueba desaparece | Expiró por inactividad: se revirtió; volver a probar |
| Idioma/contraste no cambia | La preferencia se guarda en el navegador; recargar si está desactivado |
| Monaco no resalta | Elegir un motor válido en *Conexión* |

---

## 15. Referencias

- [Manual completo del sistema](MANUAL_USUARIO.md)
- [UC-04: diseño de la GUI](use-cases/UC-04-workbench-origen-local.md)
- [Revisión UI/UX](UX_REVIEW.md)
- [Matriz de paridad](PARIDAD_GUI.md)
