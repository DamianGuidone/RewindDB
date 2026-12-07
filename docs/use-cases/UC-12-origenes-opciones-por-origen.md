# UC-12 — Mostrar sólo las opciones del origen seleccionado

- **ID:** UC-12
- **Issue:** [#32](https://github.com/DamianGuidone/RewindDB/issues/32)
- **Rama:** `feat/gui-opciones-origen` (desde `main`, Etapa 12 ya mergeada)
- **Estado:** Implementado el 2026-12-07 · Campos por origen y payload acotado verificados

## 0. Evaluación arquitectónica y criterio técnico

Sin cambios de backend ni de contratos: es presentación del panel. El mapeo origen→campos vive en la SPA junto a la lista de campos que ya usa `SourcePanel`, derivado de `SourceProviderOptions` y de lo que consume cada proveedor en `SourceProviderFactory`. La API y la CLI siguen aceptando el mismo `SourceOptionsDto` (los campos extra se ignoraban; ahora además ni se envían).

## Objetivo

Que el formulario de *Orígenes remotos* muestre únicamente los campos que el origen elegido realmente usa, para que el usuario no complete datos irrelevantes ni se pierda entre siete campos siempre visibles.

## Actores

- Usuario que busca cambios en un origen concreto.
- `SourcePanel` (SPA).
- Proveedores existentes (sólo como referencia del mapeo).

## Precondiciones

- UC-11 aplicado: la sección *Conexiones* ya tiene sus propios Organización/Host y no se toca.
- `GET /api/sources` devuelve los seis orígenes con sus ids canónicos.

## Hallazgos

| Problema | Causa |
| --- | --- |
| Los siete campos se ven para cualquier origen | `optionFields` se renderiza completo sin filtrar por `sourceId` |
| Valores de otro origen viajan en el request | `toOptions` serializa todo el estado, use o no el proveedor |

## Flujo principal

1. El usuario abre *Orígenes remotos*: ve el origen por defecto con **sus** campos.
2. Cambia el origen en el desplegable: el formulario se reduce/expande a los campos de ese origen.
3. Completa esos campos y pulsa **Buscar cambios**: el request lleva sólo opciones de ese origen.
4. Al cambiar de origen se limpia la selección de conjuntos (comportamiento actual).

## Mapeo origen → campos

| Origen (`id`) | Campos visibles |
| --- | --- |
| `azure-shelveset` | Organización |
| `github-branch` | Propietario, Repositorio, Referencia base |
| `github-pr` | Propietario, Repositorio |
| `azure-git-pr` | Organización, Proyecto, Repositorio |
| `gitlab-mr` | Servidor (host), Proyecto |
| `git-local` | Ruta, Referencia base |

## Flujos alternativos y excepciones

- **Origen desconocido** (id no mapeado): se muestran todos los campos (fallback conservador, nunca menos de lo necesario).
- **Cambiar de origen** conserva lo tipeado en campos comunes; los ocultos no se envían.

## Postcondiciones

- El usuario ve y completa sólo lo que el proveedor consume.
- El payload de `changes`/`materialize` no incluye opciones ajenas al origen.

## Reglas de negocio

- La sección *Conexiones* (UC-11) no se modifica: Organización/Host ahí son de la prueba de conexión.
- Sin secretos nuevos: todo sigue siendo opciones públicas.

## Diagrama de secuencia

```mermaid
sequenceDiagram
    actor U as Usuario
    participant Panel as SourcePanel
    participant API as RewindDB.Api

    U->>Panel: elegir origen (gitlab-mr)
    Panel-->>U: sólo Servidor y Proyecto visibles
    U->>Panel: completar y Buscar cambios
    Panel->>API: POST /api/sources/changes {sourceId, options:{host, project}}
    API-->>Panel: conjuntos de cambios
```

## Diseño detallado

- En `SourcePanel`: `fieldsBySource: Record<string, string[]>` junto a `optionFields`; `visibleFields = optionFields.filter(...)` según `sourceId` (fallback: todos).
- `toOptions` filtra por los campos visibles del origen actual, de modo que `changes` y `materialize` envían sólo esas opciones.

## Criterios de aceptación

- [x] Al elegir cada origen se ven exactamente sus campos (tabla de arriba).
- [x] El request de búsqueda/materialización no incluye opciones de otros orígenes.
- [x] La sección *Conexiones* y el resto del panel funcionan igual que en UC-11.
- [x] `npm test` **41/41** y `npm run build` OK; sin cambios en .NET.
