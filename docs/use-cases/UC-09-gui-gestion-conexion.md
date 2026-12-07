# UC-09 — Gestión de perfiles/proyectos y campos en dos columnas

- **ID:** UC-09
- **Issue:** [#28](https://github.com/DamianGuidone/RewindDB/issues/28)
- **Rama:** `feat/gui-ide-tabs`
- **Estado:** Implementado el 2026-12-07 · Alta/baja de perfiles/proyectos y campos en dos columnas verificados

## 0. Evaluación arquitectónica y criterio técnico

No hay cambio estructural: `IProjectRepository`/`JsonProjectRepository` ya persiste perfiles y proyectos sin contraseñas. Faltan endpoint de escritura y pantallas de gestión. Se mantiene Clean + Hexagonal; la API expone upsert/delete aditivos y la SPA consume el paquete `db-connection-panel` sin cambios de contrato.

## Objetivo

Responder en la propia herramienta:

1. Cómo se establece un perfil y se ven los guardados.
2. Campos de conexión en **dos columnas** para aprovechar el ancho lateral.
3. Dónde se crean proyectos (hoy no existe panel).

Alcance acotado a la vista *Conexión*; el resto de pantallas de gestión se planifica después.

## Actores

- Usuario que configura conexiones repetibles.
- API (`IProjectRepository`, `JsonProjectRepository` en `%AppData%\RewindDB`).
- Paquete `db-connection-panel` (campos reutilizables).

## Precondiciones

- UC-05/06/07/08 aplicados.
- `/api/profiles` y `/api/projects` devuelven catálogos (sólo lectura hoy).
- `SaveProfilesAsync`/`SaveProjectsAsync` ya existen en el repositorio.

## Hallazgos

| # | Pregunta del usuario | Estado actual |
| --- | --- | --- |
| 1 | ¿Cómo se establece un perfil? | No se puede desde la GUI: sólo se selecciona si ya existe en `profiles.json`. No hay POST ni formulario. |
| 2 | ¿Campos en dos columnas? | El paquete apila todo en una columna (`fieldset { display:grid }` sin columnas). |
| 3 | ¿Dónde está el panel de proyectos? | No existe: sólo lectura por `GET /api/projects` y selección en la GUI. |

## Flujo principal

1. El usuario completa motor/servidor/base/usuario/timeouts en dos columnas.
2. Escribe un nombre en **Guardar perfil como** y pulsa **Guardar perfil**: la API hace upsert por nombre (sin password) y la lista guardada se actualiza.
3. La lista de perfiles guardados muestra motor, servidor, base y usuario; permite **Usar** y **Eliminar**.
4. En **Proyecto**, completa nombre, perfil, base, carpetas de scripts/rollback/logs y habilitado; pulsa **Guardar proyecto**.
5. La lista de proyectos muestra perfil, base y carpetas; permite **Usar** (precarga carpetas) y **Eliminar**.

## Flujos alternativos y excepciones

- **Nombre vacío o motor inválido:** error visible junto al formulario; no se guarda.
- **Perfil/proyecto duplicado:** upsert por nombre (actualiza, no duplica).
- **Eliminar en uso:** se quita de la lista; la conexión actual en el editor no se modifica.
- **Sin perfiles:** el selector de proyecto muestra la opción vacía y el alta de perfil queda disponible.

## Postcondiciones

- Perfiles y proyectos persisten en `%AppData%\RewindDB` sin contraseñas.
- La vista Conexión muestra campos en dos columnas y gestión completa.

## Reglas de negocio

- Nunca se guarda password; la autenticación por usuario usa `REWINDDB_DB_PASSWORD` al ejecutar.
- Upsert por `Name` (insensible a mayúsculas en la práctica de la UI).
- Eliminar es explícito y no afecta ejecuciones en curso.

## Diagrama de secuencia

```mermaid
sequenceDiagram
    actor U as Usuario
    participant GUI as Vista Conexión
    participant API as RewindDB.Api
    participant Repo as JsonProjectRepository

    U->>GUI: completar conexión + nombre
    GUI->>API: POST /api/profiles {name, providerId, server, database, userName, timeouts}
    API->>Repo: LoadProfilesAsync + upsert + SaveProfilesAsync
    Repo-->>API: profiles.json actualizado
    API-->>GUI: ProfileDto[]
    U->>GUI: completar proyecto + Guardar proyecto
    GUI->>API: POST /api/projects {name, connectionProfileName, scriptsFolder, ...}
    API->>Repo: LoadProjectsAsync + upsert + SaveProjectsAsync
    API-->>GUI: ProjectDto[]
    U->>GUI: Eliminar
    GUI->>API: DELETE /api/profiles/{name} o /api/projects/{name}
    API-->>GUI: lista actualizada
```

## Diseño detallado

### API aditiva

| Endpoint | Body | Respuesta |
| --- | --- | --- |
| `POST /api/profiles` | `ProfileDto` | `ProfileDto[]` actualizada (upsert por nombre) |
| `DELETE /api/profiles/{name}` | — | `ProfileDto[]` actualizada |
| `POST /api/projects` | `ProjectDto` | `ProjectDto[]` actualizada (upsert por nombre) |
| `DELETE /api/projects/{name}` | — | `ProjectDto[]` actualizada |

Validación: nombre obligatorio; perfil exige motor conocido; proyecto exige nombre y carpeta de scripts.

### GUI

- `ConnectionFields`: nombre de perfil + Guardar; lista guardada con Usar/Eliminar; formulario de proyecto + lista con Usar/Eliminar.
- CSS: `.connection-fields .db-connection-panel fieldset` en dos columnas; motor y botón a ancho completo.
- Cliente: `saveProfile`, `deleteProfile`, `saveProject`, `deleteProject`.

## Criterios de aceptación

- [x] Se puede guardar/actualizar/eliminar un perfil desde la GUI y verlo en la lista.
- [x] Se puede guardar/actualizar/eliminar un proyecto desde la GUI y usarlo para precargar carpetas.
- [x] Los campos de conexión se presentan en dos columnas (motor y botón a ancho completo).
- [x] Sin contraseñas persistidas. Verificación: `npm test` **34/34**, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 62/62; smoke HTTP con `APPDATA` temporal (alta, 400 ante motor inválido y baja) y 298 claves `.resx`.
