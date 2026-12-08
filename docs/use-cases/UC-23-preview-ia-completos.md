# UC-23 — Preview e IA completos

- **ID:** UC-23
- **Issue:** [#45](https://github.com/DamianGuidone/RewindDB/issues/45)
- **Rama:** `feat/preview-ia-completo` (desde `main`; Etapa 24 del plan de completitud)
- **Estado:** Implementado el 2026-12-07 · Export CSV y estado IA verificados

## 0. Evaluación arquitectónica y criterio técnico

Cambios chicos y aditivos: la exportación del preview es 100% cliente (el reporte ya viaja completo en `ImpactReport`), y el estado de IA es un GET nuevo que no ejecuta nada —sonda liviana a Ollama con timeout corto y presencia de `REWINDDB_AI_KEY` para Gemini, mismas variables que ya usan los generadores—. Sin cambios en `rollback-suggest` ni en los proveedores.

## Objetivo

1. **Exportar el reporte de impacto** (CSV descargable) desde el panel de preview.
2. **Saber si hay IA usable antes de pedirla**: estado por proveedor en el panel de IA; si ninguno está configurado, el botón se deshabilita con la explicación (qué variable setear), en vez de fallar tras el clic.
3. **Aviso sobre los avisos**: nota accionable junto a la tabla cuando hay warnings.

## Hallazgos

| Hoy | Problema |
| --- | --- |
| Preview sólo en pantalla | No se puede adjuntar/compartir el análisis ni archivarlo |
| IA sin estado previo | Recién al sugerir se descubre que Ollama no corre o falta la key |
| Warnings como texto suelto | No queda claro qué hacer con ellos |

## Flujo principal

1. **Analizar impacto** → tabla como hoy + **Exportar reporte** descarga `preview-<fecha>.csv` (script, sentencia, categoría, reversible, avisos).
2. Al abrir *Ejecución*, el panel de IA consulta `GET /api/ai/status`: muestra el proveedor listo (`Ollama · llama3.2`) o la nota de configuración con el botón deshabilitado.
3. Con proveedor listo, **Sugerir rollback** funciona como hoy (nunca aplica solo).

## Diseño detallado

### API aditiva

- `GET /api/ai/status` → `AiStatusDto { Providers: [{ Id, Configured, Detail }] }`:
  - `ollama`: probe `GET {REWINDDB_OLLAMA_ENDPOINT ?? http://localhost:11434}/api/version` con timeout 2 s; `Detail` = modelo (`REWINDDB_OLLAMA_MODEL ?? llama3.2`) si responde, si no el endpoint.
  - `gemini`: `Configured` = hay `REWINDDB_AI_KEY`; `Detail` = modelo (`REWINDDB_AI_MODEL ?? gemini-2.5-flash`) o el nombre de la variable faltante.

### GUI

- `PreviewPanel`: botón **Exportar reporte** (blob CSV con escape RFC 4180) visible con reporte; nota `PreviewWarnHint` cuando `warnings > 0`.
- `AiPanel`: fetch de estado al montar; línea de proveedor con `Key` por proveedor listo; sin ninguno → nota `AiNotConfigured` y botón deshabilitado. Si el estado no carga, se comporta como hoy (botón habilitado).

## Criterios de aceptación

- [x] Exportar descarga un CSV con una fila por ítem (estado correcto de comillas/comas).
- [x] Sin IA configurada, el panel lo dice antes del clic y deshabilita Sugerir; con Ollama/Gemini listos, muestra cuál y habilita.
- [x] Con warnings, la nota accionable acompaña la tabla.
- [x] `npm test` **58/58**, `dotnet test` 71+3 omitidos, builds y CI en verde; OpenAPI regenerado; smoke de `/api/ai/status` (ollama/gemini en false con detalle); 350 claves `.resx`.
