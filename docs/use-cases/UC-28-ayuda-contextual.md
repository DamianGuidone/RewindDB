# UC-28 — Ayuda contextual, onboarding y accesibilidad

- **ID:** UC-28
- **Issue:** [#50](https://github.com/DamianGuidone/RewindDB/issues/50)
- **Rama:** `feat/ayuda-contextual` (desde `main`; Etapa 29 del plan de completitud)
- **Estado:** Implementado el 2026-12-07 · Ayuda por panel y onboarding verificados

## 0. Evaluación arquitectónica y criterio técnico

Sólo SPA: el manual integrado ya soporta abrir en una sección (`initialSectionId`, UC-11), así que la ayuda contextual es un botón por panel que llama al mismo `openManual(section)` del shell. El onboarding es estado local (`localStorage`, patrón existente) derivado de señales que la app ya tiene (motor elegido, contenido en el editor, primera ejecución de prueba vía callback nuevo de `TrialPanel`). Sin cambios de API.

## Objetivo

1. **Ayuda contextual:** botón de manual en cada panel que abre el manual integrado en su sección.
2. **Onboarding de primera vez:** tarjeta *Primeros pasos* con 3 pasos accionables (elegir motor/preset → insertar snippet o escribir SQL → primera prueba), ocultable y persistida.
3. **Pasada a11y mínima:** foco inicial al abrir el manual, `aria-live` en la barra de estado y nombres accesibles en los nuevos controles.

## Mapeo panel → sección del manual

| Panel | Sección |
| --- | --- |
| Archivos locales | `files` |
| Orígenes remotos | `tokens` |
| Plan | `flow` |
| Conexión | `first` |
| Snippets | `snippets` (nueva) |
| Ejecución | `undo` |
| Preview | `flow` |
| Consola de pruebas | `first` |
| Historial | `undo` |

## Diseño detallado

- `HelpButton` compartido (`sectionId`, `onOpenHelp?`): botón ícono `manual` con nombre accesible *Manual de usuario*; no renderiza sin callback.
- Cada panel recibe `onOpenHelp(section)` desde `App` (mismo `openManual` del shell) y lo muestra junto a su título en una fila `.panel-title-row`.
- Sección nueva `snippets` en `ManualDialog` (título/texto desde `.resx`).
- Onboarding en `App`: tarjeta sobre el editor con los 3 pasos (estado derivado: `connection.providerId`, contenido distinto del borrador inicial o documento abierto, `rewinddb.firstTrialDone`), botones que navegan (`focusPanel`/`openBottom`) y *Ocultar* persistido (`rewinddb.onboardingDone`); se oculta sola al completar los 3.
- `TrialPanel` avisa con `onExecuted?` tras cada ejecución exitosa (para marcar el paso 3).
- A11y: `autoFocus` en el botón cerrar del manual; `aria-live="polite"` en el footer de estado.

## Criterios de aceptación

- [x] Cada panel listado tiene botón de ayuda que abre el manual en su sección.
- [x] La tarjeta de primeros pasos aparece en la primera visita, sus pasos navegan y se marca/hide correctamente (persistido).
- [x] El manual recibe foco al abrirse y la barra de estado anuncia cambios.
- [x] `npm test` **64/64** y builds en verde; textos nuevos desde `.resx` (376 claves).
