# RewindDB.Web (UC-03, Fase 4)

SPA de Vite + React + TypeScript servida por la API. Cubre el flujo completo de
la GUI: origen → plan → conexión → editor → ejecución → prueba. Avalonia sigue
funcionando hasta la Fase 6.

## Desarrollo

La API debe estar escuchando en `http://localhost:5036` (puede cambiarse con
`REWINDDB_API`). Vite proxea `/api`, `/openapi` y `/swagger` hacia ella.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # Vitest + Testing Library (jsdom)
npm run build    # type-check + bundle en dist/
```

## Pantallas

| Paso | Componente | Endpoints |
| --- | --- | --- |
| Origen | `SourcePanel` | `/api/sources`, `/api/sources/changes`, `/api/sources/materialize`, `/api/profiles`, `/api/projects` |
| Plan | `PlanPanel` | `/api/plans` |
| Conexión | `ConnectionFields` + `db-connection-panel` | `/api/engines`, `/api/profiles`, `/api/projects` |
| Editor | `SqlEditor` (Monaco local, diff y minimapa) | `/api/scripts/content`, `/api/engines` (`keywords`) |
| Ejecución | `PreviewPanel`, `ExecutionPanel`, `AiPanel` | `/api/preview`, `/api/apply`, `/api/rollback`, `/api/undo`, `/api/rollback-suggest` |
| Prueba | `TrialPanel` | `/api/trials*`, heartbeat cada 60 s |

El estado se concentra en `src/state/appState.ts` (`useReducer`) y cada acción
asíncrona usa `src/hooks/useAsync.ts`. Los tipos vienen de `src/api/client.ts`,
generado desde el OpenAPI de la API.

## Editor Monaco

`monaco-editor@0.53.0` se sirve desde el bundle con `@monaco-editor/react`
(`loader.config({ monaco })` y worker de Vite), **sin CDN**: la GUI funciona sin
red. La versión se fijó porque las siguientes dependían de `dompurify` con un
aviso de seguridad alto (`npm audit` limpio con 0.53.0). El resaltado SQL usa
las palabras clave que expone `EngineDto.keywords` (mismo origen que Avalonia).
Monaco se carga en un chunk aparte al abrir el paso "Editor"; en tests se usa
un `textarea` accesible (`import.meta.env.VITEST`).

## Producción

`dotnet build src/RewindDB.Api/RewindDB.Api.csproj` copia `dist/` a
`src/RewindDB.Api/wwwroot` (destino `CopyWebDistToWwwroot`). La API sirve los
archivos estáticos, las rutas `/api/*` desconocidas devuelven 404 y cualquier
otra ruta cae en `index.html`. Ejecuta `npm run build` antes del build de .NET.

## Cliente tipado

`src/api/schema.d.ts` se genera desde `openapi/v1.json`, captura del documento
que expone la API en `/openapi/v1.json`. Cuando cambien los DTO:

1. Arrancar la API y actualizar `openapi/v1.json`.
2. `npm run generate:api`.
3. Ajustar `src/api/client.ts` si aparecieron nuevos endpoints.

## i18n y accesibilidad (Fase 5)

Los textos viven en `src/RewindDB.Infrastructure/Localization/Messages*.resx`
(187 claves). Tras cambiarlos, regenera los JSON con el script central:

```bash
python ../../.opencode/tools/check_resx_parity.py \
  ../RewindDB.Infrastructure/Localization/Messages.resx \
  ../RewindDB.Infrastructure/Localization/Messages.en.resx \
  --json-out src/i18n
```

`I18nProvider` expone `useI18n()` (`t`, `culture`, `setCulture`,
`highContrast`, `setHighContrast`). El selector de idioma cambia los textos al
instante y envía `?culture=` a la API; el selector de alto contraste persiste la
preferencia y aplica `data-contrast="high"` y el tema `hc-black` de Monaco.
El proveedor tiene un valor por defecto (es-AR) para usar componentes aislados
en tests o Storybook.

## Seguridad

Ninguna credencial viaja al navegador: `ConnectionDto` no contiene password y
los secretos se leen del entorno en el servidor. La IA sólo sugiere: jamás se
envía a `apply` ni a `trial` sin confirmación humana. Las rutas de archivos se
validan en el servidor (`AllowedPathPolicy`).
