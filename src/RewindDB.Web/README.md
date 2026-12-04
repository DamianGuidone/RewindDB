# RewindDB.Web (UC-03, Fase 1)

SPA de Vite + React + TypeScript. Es el adaptador de entrega que sustituirá a
Avalonia; por ahora muestra el catálogo real de la API como base de la migración.
Avalonia sigue funcionando hasta la Fase 6.

## Desarrollo

La API debe estar escuchando en `http://localhost:5036` (puede cambiarse con
`REWINDDB_API`). Vite proxea `/api`, `/openapi` y `/swagger` hacia ella.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # Vitest + Testing Library (jsdom)
npm run build    # type-check + bundle en dist/
```

## Producción

`dotnet build src/RewindDB.Api/RewindDB.Api.csproj` copia `dist/` a
`src/RewindDB.Api/wwwroot` (destino `CopyWebDistToWwwroot`). La API sirve los
archivos estáticos, las rutas `/api/*` desconocidas devuelven 404 y cualquier
otra ruta cae en `index.html`. Por eso conviene ejecutar `npm run build` antes
del build de .NET.

## Cliente tipado

`src/api/schema.d.ts` se genera desde `openapi/v1.json`, que es una captura del
documento que expone la API en `/openapi/v1.json`. Cuando cambien los DTO:

1. Arrancar la API y actualizar `openapi/v1.json`.
2. `npm run generate:api`.
3. Ajustar `src/api/client.ts` si aparecieron nuevos endpoints.

Los endpoints declaran `.Produces<T>()` para que el OpenAPI incluya los
esquemas de respuesta; de otro modo el cliente no podría generarse con tipos.

## Seguridad

Ninguna credencial viaja al navegador: `ConnectionDto` no contiene password y
los secretos se leen del entorno en el servidor.
