# Licencias de terceros

Licencia del proyecto: **MIT** (`LICENSE`). Esta tabla declara las licencias de las dependencias directas verificadas desde sus `.nuspec`.

| Paquete | Versión | Licencia | Compatible con MIT |
| --- | --- | --- | --- |
| Avalonia / Avalonia.Desktop / Avalonia.Themes.Fluent | 12.2.1 | MIT | Sí |
| coverlet.collector | 6.0.4 | MIT | Sí |
| DuckDB.NET.Data.Full | 1.5.6.1 | MIT | Sí |
| FirebirdSql.Data.FirebirdClient | 10.3.4 | IDPL 1.0 | Sí, con aviso |
| LibGit2Sharp | 0.32.0 | MIT | Sí |
| Microsoft.AspNetCore.OpenApi | 10.0.13 | MIT | Sí |
| Microsoft.Data.SqlClient | 8.0.0 | MIT | Sí |
| Microsoft.Data.Sqlite | 11.0.0 | MIT | Sí |
| Microsoft.NET.Test.Sdk | 17.14.1 | MIT | Sí |
| MySqlConnector | 3.0.0 | MIT | Sí |
| Npgsql | 11.0.0 | PostgreSQL License | Sí |
| Octokit | 14.0.0 | MIT | Sí |
| Oracle.ManagedDataAccess.Core | 23.26.401 | Oracle Free Distribution, Hosting and Use Terms | **No OSI** — revisar |
| Swashbuckle.AspNetCore.SwaggerUI | 11.0.1 | MIT | Sí |
| xunit / xunit.runner.visualstudio | 2.9.3 / 3.1.4 | Apache-2.0 | Sí |

## Observaciones

- **Firebird (IDPL 1.0)**: licencia permisiva pero requiere conservar el aviso del autor original. El paquete incluye `license.txt`; no hace falta copiarlo al producto, pero sí respetar la notificación.
- **Oracle**: los términos de distribución gratuita de Oracle **no son una licencia de código abierto reconocida por OSI**. El paquete se redistribuye como dependencia del proveedor Oracle. Antes de publicar un release que lo incluya, conviene:
  1. confirmar que los términos permiten la redistribución en el contexto del tool, o
  2. mover el proveedor Oracle a un paquete separado/opcional y documentar que el usuario debe aceptar los términos de Oracle.
- **Npgsql (PostgreSQL License)**: permisiva, similar a MIT/BSD.
- El resto son MIT o Apache-2.0.

Esta tabla se genera con `dotnet list package` y la lectura de los `.nuspec` en la caché de NuGet. Actualizarla al subir versiones.
