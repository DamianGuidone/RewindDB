# UC-06 — Acciones visibles de ejecución y resultados en el editor

- **ID:** UC-06
- **Issue:** [#25](https://github.com/DamianGuidone/RewindDB/issues/25)
- **Rama:** `feat/gui-ide-tabs`
- **Estado:** Implementado el 2026-12-07 · Barra de acciones del editor y resultados por tab verificados

## 0. Evaluación arquitectónica y criterio técnico

No hay cambio de arquitectura: se mantiene React/Vite/TS y el backend hexagonal. El problema es de **affordance**: preview, apply y trial existen, pero están escondidos en el panel inferior y los botones quedan deshabilitados sin explicación. La corrección es estado de presentación local (señales hacia paneles existentes) y una barra de acciones junto al editor.

## Objetivo

Que cualquier usuario vea, desde el editor, cómo **analizar**, **probar** y **aplicar** el SQL actual, y que los resultados queden visibles en la tab correcta sin buscar botones entre paneles.

## Actores

- Usuario que prueba un script o un borrador SQL.
- `RewindDB.Api` (preview/apply/trials).
- Shell IDE y panel inferior.

## Precondiciones

- UC-05 aplicado en `feat/gui-ide-tabs`.
- Conexión configurada o preset `:memory:`; para preview/apply, carpeta de scripts.
- Editor con SQL (documento o borrador).

## Hallazgos

| # | Hallazgo | Impacto |
| --- | --- | --- |
| 1 | Las acciones principales viven sólo en el panel inferior; el editor sólo muestra Guardar. | El usuario no encuentra cómo ejecutar. |
| 2 | Los botones se deshabilitan sin decir por qué falta conexión/carpeta. | Sensación de herramienta incompleta/“verde”. |
| 3 | Probar exige abrir la consola, pulsar Probar y recién Ejecutar. | Fricción inneces para el caso más común: “quiero ver qué pasa”. |
| 4 | Los resultados quedan en otra tab sin navegación guiada por la acción. | Hay que buscar el resultado después de ejecutar. |

## Flujo principal

1. El usuario selecciona un script o escribe en el **Borrador SQL**.
2. En la barra de acciones del editor pulsa **Analizar impacto**, **Ejecutar prueba** o **Aplicar plan…**.
3. Si falta conexión, se abre la vista *Conexión*; si falta carpeta para preview/apply, se abre *Archivos locales*.
4. Preview ejecuta el análisis y muestra la tab *Ejecución* con el reporte.
5. Ejecutar prueba abre la transacción si hace falta, ejecuta el SQL del editor y muestra filas/errores en la tab *Consola SQL*.
6. Aplicar plan… abre la confirmación existente en *Ejecución*; recién el segundo clic escribe en la base.
7. Guardar y Guardar rollback permanecen junto a las acciones, con el aviso de cambios sin guardar visible.

## Flujos alternativos y excepciones

- **Trial expirado:** la consola avisa y vuelve a estado vacío; el usuario puede reintentar.
- **Error de proveedor:** el mensaje aparece en la tab del resultado, sin credenciales.
- **Doble clic / StrictMode:** cada señal de ejecución se procesa una sola vez por incremento.
- **Sin SQL:** el Borrador/SQL seleccionado vacío deshabilita la prueba con explicación visible.

## Postcondiciones

- Las tres acciones principales están visibles junto al editor en todo momento.
- El resultado de la acción invocada queda en la tab abierta correspondiente.
- Apply sigue requiriendo confirmación explícita; la prueba sigue descartándose por defecto.

## Reglas de negocio

- Ejecutar prueba = transacción reversible (descartar por defecto).
- Aplicar = sólo scripts seleccionados, sólo tras doble confirmación.
- Sin secretos en el navegador; sin cambios de API ni de casos de uso.

## Diagrama de secuencia

```mermaid
sequenceDiagram
    actor U as Usuario
    participant Ed as Editor (UC-06)
    participant Shell as Shell IDE
    participant P as PreviewPanel
    participant T as TrialPanel
    participant E as ExecutionPanel
    participant API as RewindDB.Api

    U->>Ed: Analizar impacto
    alt sin carpeta/conexión
        Ed->>Shell: abrir Archivos/Conexión
    else listo
        Ed->>Shell: abrir tab Ejecución + señal preview
        Shell->>P: ejecutar preview
        P->>API: POST /api/preview
        API-->>P: ImpactReportDto
    end
    U->>Ed: Ejecutar prueba
    alt sin conexión
        Ed->>Shell: abrir Conexión
    else listo
        Ed->>Shell: abrir tab Consola SQL + señal trial
        Shell->>T: begin (si falta) + execute(SQL actual)
        T->>API: POST /api/trials y /execute
        API-->>T: filas/errores
    end
    U->>Ed: Aplicar plan…
    alt sin carpeta/conexión
        Ed->>Shell: abrir Archivos/Conexión
    else listo
        Ed->>Shell: abrir tab Ejecución + pendiente apply
        U->>E: Confirmar apply
        E->>API: POST /api/apply
        API-->>E: ExecutionResultDto
    end
```

## Diseño detallado

- Nueva **barra de acciones del editor** (siempre visible): Guardar, Guardar rollback, Analizar impacto, Ejecutar prueba y Aplicar plan….
- Señales incrementales desde `App`: `previewSignal`, `trialSignal`, `applySignal`.
- `PreviewPanel.runSignal`: ejecuta el análisis una vez por señal.
- `TrialPanel.runSignal`: abre la transacción si no hay una y ejecuta el SQL actual una vez por señal.
- `ExecutionPanel.applySignal`: deja la confirmación de apply lista (`pending='apply'`); nunca ejecuta sola.
- Si faltan prerrequisitos, la acción abre la vista correcta en vez de quedar deshabilitada sin explicación.

## Criterios de aceptación

- [x] Los botones Analizar/Ejecutar prueba/Aplicar están en el editor y son encontables sin abrir el panel inferior.
- [x] Ejecutar prueba desde el editor abre la transacción, ejecuta el SQL actual y muestra filas/errores en la consola.
- [x] Analizar impacto desde el editor muestra el reporte en la tab Ejecución.
- [x] Aplicar desde el editor abre la confirmación existente; no escribe sin el segundo clic.
- [x] Sin conexión/carpeta, la acción abre la vista correcta y lo explica con tooltip.
- [x] `npm test` **25/25**, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 62/62 y smoke HTTP sin regresiones.
