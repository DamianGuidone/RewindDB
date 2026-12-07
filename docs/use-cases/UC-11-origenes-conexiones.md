# UC-11 — Conexiones a servicios de origen (GitHub/Azure/GitLab/Git local)

- **ID:** UC-11
- **Issue:** [#30](https://github.com/DamianGuidone/RewindDB/issues/30)
- **Rama:** `feat/gui-ide-tabs`
- **Estado:** Implementado el 2026-12-07 · Login por servicio con PAT en memoria del servidor verificado

## 0. Evaluación arquitectónica y criterio técnico

Sin cambio estructural ni OAuth en este paso (registrar apps OAuth por servicio es una decisión mayor: callbacks, client secrets). Para una herramienta local monousuario alcanza el patrón habitual de VS Code: **PAT pegado por el usuario, validado contra el servicio y retenido sólo en la memoria del proceso de la API** (nunca en disco, nunca devuelto al navegador, limpiable con un botón). Las variables de entorno actuales mantienen prioridad de respaldo y la CLI no cambia: la fábrica de proveedores acepta un almacén de credenciales opcional y los proveedores caen a entorno cuando no hay token de sesión.

## Objetivo

Que la vista *Orígenes remotos* permita **loggearse** en cada servicio:

1. Ver el estado de cada conexión: configurada por entorno, configurada en esta sesión, o sin configurar.
2. Pegar un token (PAT), **probarlo** contra el servicio y dejarlo activo para la sesión.
3. Quitar el token de la sesión cuando ya no se usa.
4. En Git local (sin login), probar que la ruta indicada es un repositorio válido.

## Actores

- Usuario con cuentas en GitHub / Azure DevOps / GitLab.
- API (`SourceCredentialStore` en memoria, `SourceConnectionTester`).
- Proveedores existentes (`github-branch`, `github-pr`, `azure-shelveset`, `azure-git-pr`, `gitlab-mr`, `git-local`).

## Precondiciones

- Los seis proveedores ya funcionan con credenciales por entorno (`REWINDDB_GITHUB_TOKEN`, `REWINDDB_AZURE_PAT`, `REWINDDB_GITLAB_TOKEN`).
- La GUI sólo envía opciones públicas (`SourceOptionsDto` sin secretos).

## Hallazgos

| # | Problema | Causa |
| --- | --- | --- |
| 1 | Sin login en la GUI | No hay pantalla ni endpoints de credenciales |
| 2 | Errores crípticos al buscar cambios | El 400 llega recién al listar, sin estado previo |
| 3 | Git local sin verificación | Un path inválido se descubre recién al listar ramas |

## Flujo principal

1. El usuario abre *Orígenes remotos* y ve la sección **Conexiones** con el estado de cada servicio.
2. Pega el token de GitHub (y, para Azure, la organización; para GitLab, el host) y pulsa **Probar conexión**.
3. La API valida el token contra el servicio (`GET /user`, proyectos, `GET /api/v4/user`); si responde OK, lo guarda en memoria y la tarjeta pasa a *Configurado en esta sesión* con el detalle (usuario/organización).
4. Buscar cambios y materializar usan ese token a través de la fábrica de proveedores.
5. **Quitar de la sesión** borra el token en memoria (vuelve a valer el entorno, si existe).

## Flujos alternativos y excepciones

- **Token inválido o sin red:** error visible junto a la tarjeta; no se guarda nada.
- **Sin token tipeado pero configurado:** *Probar conexión* valida la credencial vigente (sesión o entorno).
- **Servicio desconocido:** 400.
- **Git local:** sin token; *Probar conexión* valida que la ruta (campo *Ruta* de Opciones o `REWINDDB_GIT_PATH`) sea un repositorio git.

## Postcondiciones

- La sesión de la API queda autenticada por servicio hasta quitar el token o reiniciar el proceso.
- Ningún token se persiste en disco (`%AppData%`), ni viaja de vuelta al navegador, ni se loguea.

## Reglas de negocio

- Prioridad de credencial: sesión (validada) → variable de entorno.
- El estado expuesto nunca incluye el secreto: sólo servicio, origen (`environment|session|none|local`) y `hasToken`.
- Textos nuevos desde `.resx` (es-AR/en) con paridad de claves.

## Diagrama de secuencia

```mermaid
sequenceDiagram
    actor U as Usuario
    participant GUI as Orígenes remotos
    participant API as RewindDB.Api
    participant Store as SourceCredentialStore
    participant Svc as GitHub/Azure/GitLab

    U->>GUI: abrir la vista
    GUI->>API: GET /api/sources/connections
    API-->>GUI: estados sin secretos
    U->>GUI: pegar token + Probar conexión
    GUI->>API: POST /api/sources/connections/{service}
    API->>Svc: validar token (endpoint liviano)
    Svc-->>API: OK (usuario/organización)
    API->>Store: guardar token en memoria
    API-->>GUI: detalle + estados actualizados
    U->>GUI: Buscar cambios
    GUI->>API: POST /api/sources/changes
    API->>Store: token de sesión o entorno
    API-->>GUI: conjuntos de cambios
```

## Diseño detallado

### Backend

- `SourceCredentialStore` (Infrastructure/Sources): diccionario en memoria por servicio (`github`, `azure`, `gitlab`); `GetToken` resuelve sesión → entorno; `Status(service)` → `session|environment|none`.
- `SourceConnectionTester`: valida por servicio con `HttpClient` inyectable — GitHub `GET /user` (Bearer), Azure `GET /_apis/projects` (Basic PAT), GitLab `GET /api/v4/user` (PRIVATE-TOKEN), Git local abre el repo con LibGit2Sharp.
- Plumbing mínimo: los proveedores aceptan token opcional; `SourceProviderFactory` recibe el store opcional (CLI sin cambios: sin store, sólo entorno).
- Endpoints aditivos:
  - `GET /api/sources/connections` → `SourceConnectionDto[]` (sin secretos).
  - `POST /api/sources/connections/{service}` `{ token?, host?, organization?, path? }` → valida; si OK y vino token, lo guarda en sesión; responde `{ service, detail, connections }`.
  - `DELETE /api/sources/connections/{service}` → quita el token de sesión; responde la lista.

### GUI

- `SourcePanel`: sección *Conexiones* sobre el formulario actual. Tarjeta por servicio con estado, input de token (`type=password`, se limpia al conectar) y campos extra (Organización Azure / Host GitLab), botones **Probar conexión** y **Quitar de la sesión**. Git local: botón de prueba con la *Ruta* de Opciones.

## Criterios de aceptación

- [x] La vista muestra el estado de GitHub, Azure, GitLab y Git local sin exponer secretos.
- [x] Un token válido se prueba contra el servicio, queda en sesión y habilita *Buscar cambios*; uno inválido muestra error y no se guarda.
- [x] Quitar de la sesión vuelve al estado anterior (entorno o sin configurar).
- [x] Las variables de entorno siguen funcionando igual (CLI incluida: la fábrica sin store sólo usa entorno).
- [x] `npm test` **39/39**, `npm run build` OK, `dotnet build` 0/0, `dotnet test` **67/67** (5 nuevos del tester con HTTP simulado); smoke HTTP (token inválido 400 sin guardar, Git local válido, servicio desconocido 400) y 310 claves `.resx`.
