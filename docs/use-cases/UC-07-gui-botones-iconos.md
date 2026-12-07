# UC-07 — Botones de acción con iconos (referencia SSMS, diseño moderno)

- **ID:** UC-07
- **Issue:** [#26](https://github.com/DamianGuidone/RewindDB/issues/26)
- **Rama:** `feat/gui-ide-tabs`
- **Estado:** Implementado el 2026-12-07 · Iconos en editor, consola y ejecución verificados

## 0. Evaluación arquitectónica y criterio técnico

No hay cambio de arquitectura backend ni frontend: se reutiliza el sistema de iconos SVG propio (`components/Icons.tsx`, sin dependencias) y el sistema visual UC-05. Management Studio se toma sólo como referencia de **affordance** —una fila de acciones reconocible con iconos—, no como estilo visual: se conserva el lenguaje Fluent-inspirado actual (superficies, tokens, foco, alto contraste).

## Objetivo

Que las acciones principales se reconozcan de un vistazo: icono + etiqueta corta + tooltip cuando aplica, con el mismo nombre accesible que hoy para no romper navegación por teclado ni lectores de pantalla.

## Actores

- Desarrollador que trabaja con teclado y escaneo visual rápido.
- Usuario nuevo que aprende por iconos familiares (guardar, analizar, ejecutar, aplicar).

## Precondiciones

- UC-06 aplicado: barra de acciones del editor con Guardar, Guardar rollback, Analizar impacto, Ejecutar prueba y Aplicar plan….
- Sistema de iconos SVG existente con `aria-hidden`.

## Flujo principal

1. El usuario abre un script o el Borrador SQL.
2. En la barra del editor identifica de un vistazo: Guardar (disco), Guardar rollback (volver), Analizar (lupa), Ejecutar prueba (matraz) y Aplicar (play).
3. En la consola y en ejecución, los botones equivalentes reutilizan los mismos iconos: Probar, Ejecutar sentencias, Confirmar, Descartar, Aplicar, Rollback, Deshacer y Confirmar.
4. El nombre accesible sigue siendo la etiqueta de texto; el icono es decorativo (`aria-hidden`) y el tooltip refuerza el significado cuando el espacio aprieta.

## Flujos alternativos y excepciones

- **Alto contraste:** los iconos usan `currentColor` y heredan el tema; sin blur ni color decorativo obligatorio.
- **Espacio angosto:** icono + etiqueta corta; el tooltip (`title`) aclara la acción.
- **Estado deshabilitado/loading:** el icono no cambia el significado; el texto de carga existente (`WebAnalyzing`, `WebExecuting`) se conserva.

## Postcondiciones

- Toda acción principal tiene icono consistente reutilizado entre editor, consola y ejecución.
- Los nombres accesibles y los tests funcionales no cambian.

## Reglas de negocio

- Sin cambios de API, casos de uso ni seguridad: sólo presentación.
- Ningún icono sustituye por sí solo a la confirmación de apply/rollback/undo.

## Diseño detallado

| Acción | Icono nuevo/reutilizado |
| --- | --- |
| Guardar | `save` (disco) |
| Guardar rollback | `save` + retorno (`undo`) |
| Analizar impacto | `search` (lupa) |
| Ejecutar prueba / Probar | `trial` (matraz, existente) |
| Ejecutar sentencias | `execution` (play, existente) |
| Aplicar plan… | `execution` (play, existente) |
| Confirmar / Confirmar apply… | `check` |
| Descartar / Cancelar | `close` |
| Ejecutar rollback… | `undo` |
| Deshacer… | `history` (existente) |

CSS: clase `action-button` (fondo, borde, hover con acento) y tamaño de icono 15 px; los botones conservan su etiqueta visible.

### Diagrama de secuencia

```mermaid
sequenceDiagram
    actor U as Usuario
    participant Ed as Editor
    participant IC as Icon (SVG)
    participant API as RewindDB.Api

    U->>Ed: reconocer acción por icono + etiqueta
    Ed->>IC: renderizar icono aria-hidden
    U->>Ed: Ejecutar prueba / Analizar / Aplicar
    Ed->>API: señal UC-06 existente
    API-->>Ed: resultado en la tab correspondiente
```

## Criterios de aceptación

- [x] La barra del editor y los botones principales de consola/ejecución muestran icono + etiqueta.
- [x] Los nombres accesibles siguen siendo los textos actuales.
- [x] Alto contraste y `prefers-reduced-motion` respetados.
- [x] `npm test` **26/26**, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 62/62.
