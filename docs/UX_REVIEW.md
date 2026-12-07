# Revisión UI/UX — RewindDB Web (2026-12-06)

Enfoque: **herramienta de trabajo para un desarrollador**, no tutorial guiado. El usuario quiere sentir que controla qué se ejecuta, sobre qué archivos y contra qué base; la interfaz debe exponer estado y acciones, no guiarlo de la mano.

Estado analizado: SPA de 6 pasos (`App.tsx`), `SourcePanel` (orígenes remotos), `PlanPanel` (carpeta escrita a mano), `SqlEditor` (Monaco), paneles de preview/ejecución/IA/trial y `AllowedPathPolicy` en la API. Sin código nuevo aún.

## Hallazgos

| # | Severidad | Hallazgo | Evidencia |
| --- | --- | --- | --- |
| 1 | **Crítica** | **Las ediciones del editor no se aplican.** `SqlEditor.onChange` guarda el texto en `editorOverride` (memoria de `App`), pero `/api/apply` y `/api/trials/*/execute` leen el archivo del disco. El usuario edita SQL, aplica… y se ejecuta el archivo original. | `App.tsx` líneas 46, 225-231, 268-273; `ApiEndpoints.cs` (`ApplyRequest` sólo lleva carpetas) |
| 2 | **Crítica** | **El origen local de archivos no existe como tal.** `SourcePanel` sólo ofrece orígenes remotos (GitHub/Azure/GitLab/git) y materializa en una carpeta; para scripts propios hay que teclear una ruta en `PlanPanel` y pulsar "Calcular plan" a ciegas, sin ver los `.sql` disponibles ni sus rollbacks. Era una capacidad básica de la CLI y de la GUI Avalonia retirada. | `SourcePanel.tsx` (sólo `api.sourceChanges` / `materializeSource`); `PlanPanel.tsx` líneas 43-59 |
| 3 | Alta | **El wizard de 6 pasos oculta estado y obliga a navegar.** Sólo se renderiza un panel a la vez; preview, apply, IA y resultados viven en pasos distintos. El usuario debe ir y volver para contrastar qué va a ejecutar con el script que editó. Esto es un tutorial, no un workbench. | `App.tsx` líneas 154-275, `appState.ts` (`step`) |
| 4 | Alta | **Sin control real sobre el plan.** `ScriptDto.selected` se muestra como "sí/no", pero no hay forma de excluir un script; apply ejecuta el plan completo. No hay resumen previo con archivos, motor, base, opciones y `dryRun` antes de confirmar. | `PlanPanel.tsx` tabla; `ExecutionPanel.tsx` confirmación |
| 5 | Alta | **Rutas locales rechazadas por defecto.** `AllowedPathPolicy` usa CWD + temporal si no se configura `RewindDB:AllowedRoots`; una carpeta cualquiera del usuario da 400. La UI no muestra las raíces permitidas ni ofrece selector de carpeta. | `AllowedPathPolicy.cs` líneas 25-36, 66-79 |
| 6 | Media | **Rollback invisible.** El emparejamiento por sufijo `_VOLVER.sql` no se explica ni se puede crear/editar; la sugerencia de IA se inserta en el editor pero no se guarda (mismo problema que #1). | `FileSystemScriptRepository.cs` líneas 59-84; `AiPanel.tsx` |
| 7 | Media | **Sin historial ni persistencia.** `lastExecution` se pierde al recargar; no hay registro de qué se ejecutó, cuándo y con qué resultado. La conexión y las carpetas tampoco se recuerdan. | `App.tsx` líneas 40-47 |
| 8 | Media | **Sin atajos ni foco guiado por teclado.** Para una herramienta de uso repetido, no hay `Ctrl+Enter` para preview/aplicar ni navegación por paneles; la accesibilidad básica está resuelta, pero la productividad no. | Componentes y `styles.css` |
| 9 | Baja | **Textos de guiado** ("Seleccione un script en el paso 2 (Plan)…", pasos numerados) refuerzan la sensación de asistente. | `appState.ts`, `App.tsx` línea 234 |

## Propuesta de rediseño (workbench)

1. **Layout de trabajo, no pasos:** barra lateral de paneles siempre accesibles y plegables — *Archivos locales / Orígenes*, *Plan y selección*, *Editor*, *Ejecución*, *Prueba*, *Historial*. El editor ocupa el área central; la conexión y el estado del servicio quedan en una franja Compacta arriba. Se eliminan los botones numerados y los saltos automáticos entre pasos.
2. **Origen local como primera clase:** selector de carpeta con listado de `.sql` del equipo, subdirectorios y rollbacks detectados (`*_VOLVER.sql`), con casillas para incluir/excluir. La API expone `GET /api/scripts/list?folder=…` (ruta canónica, validada por `AllowedPathPolicy`, sólo `.sql`) y reutiliza `FileSystemScriptRepository`/`IScriptRepository`; el navegador nunca lee el disco directamente. La UI muestra las raíces permitidas y avisa si la carpeta está fuera.
3. **Edición con guardado explícito:** añadir `GET`/`PUT /api/scripts/content` (ya existe GET) para guardar el buffer de Monaco en el archivo permitido, y `PUT /api/scripts/rollback` para crear/actualizar `_VOLVER.sql`. "Aplicar" debe advertir si hay cambios sin guardar y permitir *Guardar y aplicar* o *Aplicar desde disco*.
4. **Control de ejecución:** resumen previo embebido con lista exacta de scripts seleccionados, motor, BD, `dryRun` y opciones; confirmación en dos pasos conservada. Preview se muestra junto a apply, no en otro paso.
5. **Historial local:** registro en `localStorage` de ejecuciones (hora, destino, scripts, resultado, mensajes), con botón "Repetir" que precarga la misma configuración. Nunca guarda secretos.
6. **Productividad:** atajos (`Ctrl+S` guardar script, `Ctrl+Enter` preview, `Ctrl+Shift+Enter` apply con confirmación), foco visible y panel plegable con `aria-expanded`. Persistir carpeta/engine/tema/idioma (sin contraseñas).

## Impacto técnico y criterio

- **No hay cambio estructural en el backend:** los endpoints nuevos son aditivos en `RewindDB.Api`, reutilizan `IScriptRepository` y `AllowedPathPolicy`; `Domain`/`Application` no se tocan.
- **Seguridad:** ningún archivo fuera de `RewindDB:AllowedRoots`; el navegador no obtiene acceso arbitrario al sistema de archivos; los secretos siguen en el entorno del servidor.
- **Reutilización:** el selector de archivos locales se diseña como componente con contrato público y tests propios, igual que `db-connection-panel` (principio operativo del usuario).
- **Propuesta por fases (UC-04):** 4.1 workbench sin pasos + paneles siempre visibles; 4.2 origen local con listado seguro; 4.3 guardado de script/rollback y resumen de ejecución; 4.4 historial, atajos y persistencia. Cada fase con tests y commit propio.

## Decisión requerida antes de escribir código

## Decisión e implementación (2026-12-07)

El usuario aprobó el **workbench completo por fases** con **origen local vía API con raíces permitidas** (UC-04, issue #22). Tras una revisión intermedia precisó la esencia buscada: una herramienta para desarrolladores acostumbrados a VS Code — aprovechamiento del espacio, paneles colapsables **y redimensionables**, y sensación de "superpoderes" para probar cualquier base de datos.

Resultado implementado:

- **Shell tipo IDE:** barra de actividad, barra lateral y panel inferior redimensionables con `ResizeHandle` (arrastre y flechas), paneles colapsables con `aria-expanded`, barra de estado y paleta de comandos (`Ctrl+Shift+P`). El editor Monaco ocupa el área central; la consola de pruebas vive en el panel inferior.
- **Origen local:** listado seguro de `.sql` (UC-04 4.2), con selección enviada al plan y a la ejecución.
- **Control y productividad:** guardado explícito de script/rollback, resumen antes de aplicar, historial con "Repetir", atajos `Ctrl+S` / `Alt+1..8` y persistencia de la sesión de trabajo.
- **Corrección detectada durante la implementación:** `Panel` estaba definido dentro de `App`, por lo que cada cambio de estado remontaba los paneles y perdía su estado local; se extrajo fuera del componente.

Verificación: `npm test` 15/15, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 62/62; smoke HTTP de listado/guardado/selección y SPA sin regresiones. Detalle técnico en `UC-04` y `MIDDLE.md`.
