# @rewinddb/db-connection-panel

Panel de conexión a bases de datos para React, pensado para **reutilizarse en
cualquier proyecto**. No importa nada de RewindDB, no hace `fetch`, no guarda
credenciales y no conoce la API: recibe motores, un esquema de campos y
callbacks por props.

## Principios de diseño

1. **Controlado:** `value` + `onChange`; el padre decide qué hacer con el valor.
2. **Sin efecto oculto:** no llama a `fetch`; `onSubmit` sólo entrega el valor validado.
3. **Sin secretos:** no hay campo de contraseña. Las credenciales se gestionan en el servidor.
4. **Por esquema:** los campos se describen con `ConnectionField`; otro proyecto puede usar los suyos.
5. **Sin acoplamiento:** tipos estructurales (`EngineOption`, `ConnectionValue`), sin dependencia de `Domain` ni de DTOs.
6. **Accesible:** etiquetas, `aria-invalid`, `aria-describedby`, `role="alert"`, `fieldset disabled`.
7. **Temable:** estilos opcionales con variables CSS; se puede usar sin importarlos.

## Instalación

```bash
npm install @rewinddb/db-connection-panel react react-dom
```

En este repositorio se consume como dependencia local:

```json
"dependencies": {
  "@rewinddb/db-connection-panel": "file:../../packages/db-connection-panel"
}
```

React y React DOM son *peer dependencies* (`^18 || ^19`).

## Uso básico

```tsx
import { useState } from 'react';
import {
  ConnectionPanel,
  emptyConnectionValue,
  type ConnectionValue,
  type EngineOption,
} from '@rewinddb/db-connection-panel';
import '@rewinddb/db-connection-panel/styles.css';

const engines: EngineOption[] = apiEngines.map((engine) => ({
  id: engine.id,
  displayName: engine.displayName,
  supportsTransactionalDdl: engine.supportsTransactionalDdl,
}));

export function ConnectionCard() {
  const [value, setValue] = useState<ConnectionValue>(emptyConnectionValue);

  return (
    <ConnectionPanel
      engines={engines}
      value={value}
      onChange={setValue}
      onSubmit={(connection) => api.plans({ scriptsFolder: '...', connection })}
    />
  );
}
```

## Props

| Prop | Tipo | Por defecto | Descripción |
| --- | --- | --- | --- |
| `engines` | `readonly EngineOption[]` | — | Motores disponibles en el selector. |
| `value` | `ConnectionValue` | — | Valor controlado. |
| `onChange` | `(value: ConnectionValue) => void` | — | Se llama con el valor fusionado tras cada edición. |
| `onSubmit` | `(value: ConnectionValue) => void` | — | Se llama sólo si la validación interna pasa. |
| `errors` | `Readonly<Record<string, string>>` | `{}` | Errores externos (p. ej. respuesta del servidor); se muestran pero no bloquean el submit. |
| `disabled` | `boolean` | `false` | Deshabilita el `fieldset` completo. |
| `loading` | `boolean` | `false` | Deshabilita, cambia el texto del botón y marca `aria-busy`. |
| `fields` | `readonly ConnectionField[]` | `defaultConnectionFields` | Esquema de campos. |
| `submitLabel` | `string` | `labels.submit` | Texto del botón. |
| `title` | `string` | `labels.title` | Leyenda del `fieldset` y nombre accesible del formulario. |
| `className` | `string` | — | Clase adicional; siempre se aplica `db-connection-panel`. |
| `id` | `string` | generado por `useId` | Prefijo de ids (útil con varias instancias o SSR). |
| `labels` | `Partial<PanelLabels>` | `defaultLabels` (español) | Traducciones y mensajes de validación. |

## Tipos exportados

`EngineOption`, `ConnectionValue`, `ConnectionField`, `ConnectionFieldOption`,
`FieldKind`, `PanelLabels`, `ConnectionPanelProps`, `FieldErrors`.

También se exportan `ConnectionFieldView` (campo individual),
`defaultConnectionFields`, `emptyConnectionValue`, `defaultLabels` y la función
pura `validateConnection`.

## Validación reutilizable

```ts
import { validateConnection, defaultConnectionFields, defaultLabels } from '@rewinddb/db-connection-panel';

const errors = validateConnection(value, defaultConnectionFields, engines, defaultLabels);
// { providerId?: string, server?: string, loginTimeoutSeconds?: string, ... }
```

No usa React, así que puede llamarse en un hook, en un worker o en otro framework.

## Otro proyecto, otro esquema

```tsx
<ConnectionPanel
  engines={[{ id: 'api', displayName: 'API REST' }]}
  value={value}
  onChange={setValue}
  fields={[
    { key: 'proyecto', label: 'Proyecto', required: true },
    {
      key: 'ambiente',
      label: 'Ambiente',
      kind: 'select',
      options: [
        { value: 'dev', label: 'Desarrollo' },
        { value: 'prod', label: 'Producción' },
      ],
    },
    { key: 'retries', label: 'Reintentos', kind: 'number', min: 0 },
  ]}
  title="Conexión a servicio"
  labels={{ engine: 'Servicio', submit: 'Conectar' }}
/>
```

La historia `OtroProyecto` de Storybook muestra exactamente este caso.

## Temas

El CSS es opcional. Si se importa, se puede cambiar sin editar el paquete:

```css
.db-connection-panel {
  --db-panel-bg: #fff;
  --db-panel-text: #111;
  --db-panel-border: #ccc;
  --db-panel-control: #f6f6f6;
  --db-panel-muted: #555;
  --db-panel-error: #b00020;
}
```

## Scripts

```bash
npm ci
npm test              # Vitest + Testing Library (jsdom)
npm run build         # JS + .d.ts + styles.css en dist/
npm run storybook     # documentación e historias en :6006
npm run build-storybook
npm run pack:check    # verifica qué incluye el paquete publicable
```

Para copiarlo a otro proyecto: basta la carpeta (o publicar el paquete). El
contrato público es `dist/index.d.ts`, las historias de Storybook son la
documentación visual y los tests son la documentación ejecutable.
