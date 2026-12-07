# Manual de la GUI tipo IDE (RewindDB Web)

La interfaz está pensada para un desarrollador que viene de Windows 11 / VS Code:
espacio aprovechado, paneles laterales redimensionables, atajos y, sobre todo,
**control**. Nada se ejecuta sin tu confirmación y siempre hay una salida segura.

> El mismo contenido está disponible dentro de la app: botón de **Manual de usuario**
> en la cabecera, icono `?` al final de la barra de actividad, o `Ctrl+Shift+P` → *Manual de usuario*.

## 1. Diseño y distribución

| Zona | Qué hace |
| --- | --- |
| Barra de actividad (izquierda) | Iconos con tooltip: archivos locales, orígenes remotos, plan, conexión, editor, ejecución, prueba e historial. El último icono abre este manual. No hay números: el tooltip nombra la acción. |
| Barra lateral | Paneles apilables y colapsables. Arrastra el separador o usa las flechas con el foco para cambiar el ancho. |
| Editor central | Monaco con diff contra el rollback, minimapa y resaltado SQL según el motor. Aquí editas y guardas. |
| Panel inferior | Resultados, impacto, IA y consola de pruebas. Arrastra hacia arriba para hacerlo más alto y hacia abajo para reducirlo; también con `ArrowUp`/`ArrowDown`. |
| Barra de estado | Motor, base, cantidad de scripts seleccionados, estado de guardado, idioma y un escudo que recuerda las reglas de seguridad. |

Los paneles se pliegan con el botón `−` / `+` de su cabecera (`aria-expanded`).
`Alt+1…8` salta al panel correspondiente.

## 2. Seguridad por diseño

- **Rutas permitidas:** la API sólo lee/escribe dentro de `RewindDB:AllowedRoots`. Si tecleas una carpeta fuera, verás `400` y las raíces permitidas en el panel.
- **Sin secretos en el navegador:** `ConnectionDto` no contiene contraseñas; los secretos se leen del entorno del servidor.
- **Confirmación explícita:** apply, rollback y undo requieren un segundo clic. El resumen muestra scripts, motor, base y opciones antes de ejecutar.
- **IA nunca ejecuta:** la sugerencia se muestra como texto y se guarda como `*_VOLVER.sql` sólo si tú pulsas *Guardar rollback*.
- **Cambios sin guardar:** si editaste el buffer y no guardaste, la pantalla lo advierte; apply ejecuta el archivo en disco, no el borrador.
- **Indicador visual:** el escudo de la barra de estado abre el manual y recuerda que todo está validado.

## 3. Flujo de trabajo

1. **Archivos locales:** escribe la carpeta de `.sql` y pulsa *Listar archivos*. Verás la ruta canónica, las raíces permitidas, los scripts y su rollback detectado (`*_VOLVER.sql`). Marca los que quieres y pulsa *Usar selección*.
2. **Plan:** pulsa *Calcular plan*. La tabla respeta el orden y permite desmarcar scripts; el resumen de ejecución refleja la selección real.
3. **Conexión:** elige perfil o proyecto guardado, o completa motor/servidor/base. Sin password.
4. **Editor:** selecciona un script del plan, edita y guarda con `Ctrl+S`. Puedes alternar el diff contra el rollback.
5. **Ejecución:** *Analizar impacto* es sólo lectura. *Aplicar plan…* pide confirmación. Rollback y undo también.
6. **Prueba:** la consola ejecuta SQL dentro de una transacción, muestra filas/errores y permite *Confirmar* o *Descartar*. Si la pestaña se cierra o hay inactividad, el servidor revierte la prueba por TTL.

## 4. Siempre puedes volver

- **Probar** abre una transacción: *Descartar* revierte; si no vuelves, expira y se revierte sola.
- **Rollback** ejecuta los scripts `*_VOLVER.sql` en orden inverso.
- **Undo** deshace un script aplicado y borra su entrada del journal.
- **Historial** guarda cada ejecución en el navegador (sin secretos); *Repetir* restaura la configuración anterior.

## 5. Atajos

| Atajo | Acción |
| --- | --- |
| `Ctrl+S` | Guardar script (o rollback si hay un borrador de IA) |
| `Ctrl+Shift+P` | Paleta de comandos |
| `Alt+1…8` | Saltar al panel correspondiente |
| `Esc` | Cerrar diálogos |
| Flechas sobre un separador | Redimensionar barra lateral / panel inferior |

## 6. Idioma, tema y accesibilidad

El selector de idioma cambia es-AR / en al instante y envía la cultura a la API para que los mensajes del servidor coincidan. El alto contraste es persistente, aplica también al panel de conexión y usa el tema `hc-black` de Monaco. La navegación es por teclado, con foco visible y tooltips accesibles en cada icono.
