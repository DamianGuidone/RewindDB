# UC-13 — Extraer `AzureDevOpsRestClient` compartido

- **ID:** UC-13
- **Issue:** [#4](https://github.com/DamianGuidone/RewindDB/issues/4)
- **Rama:** `feat/azure-rest-client` (desde `main`, Etapas 12–13 ya mergeadas)
- **Estado:** Implementado el 2026-12-07 · Cliente único verificado con tests de ambos proveedores

## 0. Evaluación arquitectónica y criterio técnico

Refactor interno sin cambio de contratos: la autenticación Basic con PAT, la resolución de organización (nombre o URL base) y los errores `Falta REWINDDB_AZURE_ORG/PAT` están duplicados hoy en `AzureShelvesetProvider`, `AzureGitPullRequestProvider` y, en versión reducida, en `SourceConnectionTester`. Se extrae un único cliente en `Infrastructure/Sources/Azure/AzureDevOpsRestClient.cs`, inyectado por constructor con `HttpClient` opcional para seguir testeando con `HttpMessageHandler` falso. La prioridad de credenciales no cambia: parámetro (sesión UC-11) → variable de entorno.

## Objetivo

Una sola implementación de credenciales Azure DevOps: mismo `GetAsync(relativeUrl)` para shelvesets, PRs Git y la prueba de conexión, con comportamiento idéntico al actual.

## Actores

- Proveedores `azure-shelveset` y `azure-git-pr`.
- `SourceConnectionTester` (prueba de conexión de UC-11).
- Tests existentes con handler falso.

## Precondiciones

- UC-11 aplicado: el PAT puede venir de la sesión (`SourceCredentialStore`) vía `SourceProviderFactory`.
- Comportamiento a preservar: base `https://dev.azure.com/{org}` o la URL si la organización ya empieza con `http`; `Accept: application/json` sólo en shelvesets.

## Hallazgos

| Duplicación | Dónde |
| --- | --- |
| Resolución org/PAT + base URL + Basic | `AzureShelvesetProvider.SendGetAsync` |
| Ídem | `AzureGitPullRequestProvider.SendGetAsync` |
| Basic manual para probar proyectos | `SourceConnectionTester.TestAzure` |

## Flujo principal (sin cambio observable)

1. El proveedor pide `GetAsync("/_apis/...")` al cliente.
2. El cliente resuelve organización y PAT (parámetro → entorno), arma la URL base y el header `Basic base64(":" + pat)`.
3. Devuelve la respuesta; el proveedor hace `EnsureSuccessStatusCode()` y parsea como hoy.

## Diseño detallado

- `AzureDevOpsRestClient(string? organization, string? personalAccessToken, HttpClient? httpClient)` con `Task<HttpResponseMessage> GetAsync(string relativeUrl, CancellationToken, bool acceptJson = false)`.
- `AzureShelvesetProvider` y `AzureGitPullRequestProvider`: reemplazan campos `_organization/_personalAccessToken/_http` + `SendGetAsync` por un `_client` creado en el constructor (misma firma pública).
- `SourceConnectionTester.TestAzure`: usa el cliente para `/_apis/projects?api-version=7.1-preview.4` (conserva su mensaje «Falta la organización…» al pre-resolver la org para el detalle).
- `SourceProviderFactory`: sin cambios (sigue pasando organización/PAT/`HttpClient` a los proveedores).

## Criterios de aceptación

- [x] Una sola implementación de credenciales/base URL Basic para Azure (proveedores + tester).
- [x] Mismos errores (`Falta REWINDDB_AZURE_ORG`, `Falta REWINDDB_AZURE_PAT`) y misma prioridad sesión → entorno.
- [x] Tests con `HttpMessageHandler` falso verdes (URL base con org nombre/URL y header Basic correctos).
- [x] `dotnet build` 0/0 y `dotnet test` **70/70** (3 nuevos en `AzureDevOpsRestClientTests`).
