using System.Text.Json.Nodes;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;

namespace RewindDB.Api;

/// <summary>
/// UC-51: descripciones para los esquemas DTO en Swagger/OpenAPI. El
/// generador de Microsoft no lee comentarios XML ni [Description], así que
/// las descripciones se inyectan con un schema transformer, por tipo y
/// propiedad (nombres JSON tal como salen en el documento).
/// </summary>
public static class OpenApiDocumentation
{
    private sealed record SchemaDoc(string Type, Dictionary<string, string> Properties);

    private static SchemaDoc Doc(string type, params (string Name, string Text)[] properties) =>
        new(type, properties.ToDictionary(p => p.Name, p => p.Text));

    private static readonly Dictionary<string, SchemaDoc> Docs = new()
    {
        ["EngineDto"] = Doc("Motor de base de datos soportado y sus capacidades.",
            ("id", "Identificador estable del motor (providerId en las conexiones)."),
            ("displayName", "Nombre visible del motor."),
            ("supportsTransactionalDdl", "true si el DDL puede revertirse en transacción (rollback seguro)."),
            ("supportsSavepoints", "true si el motor admite savepoints."),
            ("statementTerminator", "Terminador de sentencia habitual del motor (';' o 'GO')."),
            ("notes", "Notas operativas del motor."),
            ("keywords", "Palabras clave SQL para el resaltado del editor.")),
        ["SourceDto"] = Doc("Sistema de origen de código soportado (GitHub, Azure DevOps, GitLab, Git local).",
            ("id", "Identificador del sistema de origen."),
            ("displayName", "Nombre visible del sistema.")),
        ["HealthDto"] = Doc("Estado del servicio.",
            ("status", "Siempre \"ok\" si la API responde."),
            ("engines", "Cantidad de motores de base de datos registrados."),
            ("sources", "Cantidad de sistemas de origen registrados.")),
        ["ConnectionDto"] = Doc("Conexión a una base de datos. Nunca lleva contraseña: la clave se resuelve en el servidor desde variables de entorno.",
            ("providerId", "Identificador del motor (ver GET /api/engines)."),
            ("server", "Servidor o host. Para SQLite/DuckDB en memoria alcanza \"localhost\"."),
            ("database", "Nombre (SQLite: ruta del archivo o \":memory:\")."),
            ("userName", "Usuario opcional, sin contraseña."),
            ("loginTimeoutSeconds", "Timeout de conexión en segundos (defecto 5)."),
            ("queryTimeoutSeconds", "Timeout de consultas en segundos (defecto 600).")),
        ["ConnectionTestResultDto"] = Doc("Resultado de probar una conexión.",
            ("providerId", "Motor probado."),
            ("displayName", "Nombre visible del motor."),
            ("ddlReversible", "true si el DDL es reversible en transacción en este motor."),
            ("detail", "Detalle legible del resultado (p. ej. \"SQLite OK\").")),
        ["JournalEntryDto"] = Doc("Entrada del journal del servidor en la base destino.",
            ("scriptKey", "Ruta relativa del script aplicado."),
            ("appliedAt", "Fecha-hora de aplicación (ISO 8601).")),
        ["JournalListDto"] = Doc("Journal completo para la conexión pedida.",
            ("entries", "Entradas aplicadas, en el orden del journal.")),
        ["PlanRequest"] = Doc("Pedido de cálculo del plan (sin ejecutar nada).",
            ("scriptsFolder", "Carpeta raíz con los .sql; debe estar dentro de las raíces permitidas."),
            ("rollbackFolder", "Carpeta con los *_VOLVER.sql emparejados (opcional)."),
            ("dryRun", "En la GUI siempre true: el plan no ejecuta."),
            ("selectedPaths", "Ruta relativa de cada script en el orden elegido por el usuario: define incluidos y orden. Si se omite, entra todo lo seleccionado por defecto.")),
        ["PlanDto"] = Doc("Plan calculado: scripts en orden de ejecución.",
            ("count", "Cantidad de scripts del plan."),
            ("scripts", "Scripts en orden, cada uno con su estado de rollback.")),
        ["ScriptDto"] = Doc("Un script dentro del plan.",
            ("order", "Posición en la secuencia de ejecución (desde 1)."),
            ("path", "Ruta relativa del script dentro de la carpeta."),
            ("selected", "true si el usuario lo marcó para esta corrida."),
            ("rollbackPath", "Ruta del *_VOLVER.sql emparejado, o null si no tiene."),
            ("origin", "Origen del archivo (local o sistema remoto).")),
        ["ExecutionOptionsDto"] = Doc("Opciones de corrida para apply.",
            ("commitPerScript", "true: confirma al final de cada script. false: una sola transacción para todo el plan."),
            ("stopOnFirstError", "Detiene la corrida ante el primer error."),
            ("rollbackSuccessfulOnFailure", "Si algo falla, revierte con los rollbacks los scripts ya aplicados en la corrida."),
            ("dryRun", "true: simula sin escribir en la base.")),
        ["ApplyRequest"] = Doc("Pedido de aplicación del plan sobre una base.",
            ("connection", "Conexión destino (sin contraseña)."),
            ("scriptsFolder", "Carpeta de scripts (dentro de las raíces permitidas)."),
            ("rollbackFolder", "Carpeta de rollbacks (opcional)."),
            ("options", "Opciones de ejecución; si se omite se usan las de defecto."),
            ("selectedPaths", "Selección y orden elegidos por el usuario (ver PlanRequest).")),
        ["RollbackRequest"] = Doc("Pedido de ejecución de rollbacks de los scripts indicados.",
            ("connection", "Conexión destino (sin contraseña)."),
            ("scriptsFolder", "Carpeta de scripts (dentro de las raíces permitidas)."),
            ("rollbackFolder", "Carpeta de rollbacks (opcional)."),
            ("selectedPaths", "Orden de la secuencia; el servidor ejecuta los rollbacks en orden inverso.")),
        ["ScriptResultDto"] = Doc("Resultado por script dentro de una corrida.",
            ("name", "Ruta relativa del script."),
            ("status", "Estado por script (ok/error/omitido, según el motor)."),
            ("elapsedSeconds", "Duración en segundos."),
            ("message", "Mensaje del script si lo hubo (error o aviso).")),
        ["ExecutionResultDto"] = Doc("Reporte completo de una corrida (apply, rollback o undo).",
            ("executed", "Scripts ejecutados."),
            ("errors", "Scripts con error."),
            ("elapsedSeconds", "Duración total en segundos."),
            ("success", "true si no hubo errores."),
            ("messages", "Bitácora legible de la corrida."),
            ("scripts", "Resultado por script.")),
        ["TrialStartRequest"] = Doc("Pedido de apertura de una transacción de prueba.",
            ("connection", "Conexión de la prueba (sin contraseña).")),
        ["TrialDto"] = Doc("Prueba abierta: transacción reversible en curso.",
            ("id", "Identificador de la prueba (carpeta de las rutas /api/trials/{id})."),
            ("providerId", "Motor de la conexión."),
            ("ddlRollbackSafe", "true si el DDL dentro de la prueba es reversible."),
            ("warnings", "Avisos de la prueba (p. ej. DDL no reversible)."),
            ("expiresAtUtc", "Vence por inactividad (TTL): vencida, el servidor la revierte sola.")),
        ["TrialExecuteRequest"] = Doc("SQL a ejecutar dentro de la prueba.",
            ("script", "Texto SQL completo; se parte por sentencia con el terminador del motor.")),
        ["TrialStatementDto"] = Doc("Resultado de una sentencia dentro de la prueba.",
            ("statement", "Sentencia ejecutada."),
            ("elapsedSeconds", "Duración en segundos."),
            ("error", "Mensaje de error si la sentencia falló, o null."),
            ("rows", "Filas devueltas por una consulta (null si no devuelve filas)."),
            ("columns", "Nombres reales de columna de la consulta, en orden.")),
        ["TrialResultDto"] = Doc("Resultados de ejecutar el SQL de prueba.",
            ("statements", "Resultado por sentencia, en orden."),
            ("warnings", "Avisos vigentes de la prueba.")),
        ["TrialStatusDto"] = Doc("Estado nuevo de la prueba.",
            ("id", "Identificador de la prueba."),
            ("status", "\"active\" (heartbeat), \"committed\" o \"rolled back\".")),
        ["PreviewRequest"] = Doc("Pedido de preview de impacto (dry-run): estima sin escribir.",
            ("connection", "Conexión destino (sin contraseña)."),
            ("scriptsFolder", "Carpeta de scripts (dentro de las raíces permitidas)."),
            ("rollbackFolder", "Carpeta de rollbacks (opcional)."),
            ("selectedPaths", "Selección y orden elegidos por el usuario.")),
        ["ImpactItemDto"] = Doc("Impacto estimado de una sentencia.",
            ("scriptName", "Script de origen."),
            ("statement", "Sentencia analizada."),
            ("category", "Categoría (create-table, alter, insert, update, delete, …)."),
            ("reversible", "true si la sentencia tiene rollback posible."),
            ("estimatedRows", "Filas afectadas estimadas, si se pudieron calcular."),
            ("warnings", "Avisos para el usuario (p. ej. sin rollback).")),
        ["ImpactReportDto"] = Doc("Informe de impacto completo del plan.",
            ("count", "Cantidad de sentencias analizadas."),
            ("warnings", "Total de avisos."),
            ("items", "Detalle por sentencia.")),
        ["UndoRequest"] = Doc("Pedido de undo de un script ya aplicado.",
            ("connection", "Conexión destino (sin contraseña)."),
            ("scriptsFolder", "Carpeta de scripts (dentro de las raíces permitidas)."),
            ("rollbackFolder", "Carpeta de rollbacks (opcional)."),
            ("journalKey", "Ruta relativa del script aplicado; debe existir en el journal.")),
        ["SuggestRequest"] = Doc("Pedido de sugerencia de rollback con IA (nunca se aplica sola).",
            ("scriptPath", "Ruta del script a revertir."),
            ("providerId", "Motor sobre el que se sugiere el rollback.")),
        ["SuggestDto"] = Doc("Rollback sugerido por IA, para revisión humana.",
            ("sql", "Rollback sugerido (borrador: revisar y guardar a mano)."),
            ("providerId", "Motor de la sugerencia."),
            ("model", "Modelo IA que lo generó."),
            ("isVerified", "true sólo si el generador verificó la sugerencia contra el motor."),
            ("cannotReverse", "true si la operación no tiene reverso posible."),
            ("notes", "Notas y límites de la sugerencia.")),
        ["AiProviderStatusDto"] = Doc("Estado de un proveedor de IA, sin secretos.",
            ("id", "\"ollama\" o \"gemini\"."),
            ("configured", "true si está alcanzable/configurado."),
            ("detail", "Modelo activo o endpoint, según el estado (nunca la clave).")),
        ["AiStatusDto"] = Doc("Estado de todos los proveedores de IA.",
            ("providers", "Ollama y Gemini.")),
        ["ObjectDefinitionRequest"] = Doc("Pedido de la definición vigente de un objeto (sólo lectura: no ejecuta el script ni toca el journal).",
            ("connection", "Conexión a la base (sin contraseña)."),
            ("script", "Texto del script cuyo CREATE/ALTER se quiere comparar.")),
        ["ObjectDefinitionDto"] = Doc("Definición actual del objeto en la BD y rollback autogenerado desde ella.",
            ("supported", "false si no se detectó un CREATE/ALTER soportado o el motor no lo permite en esta versión."),
            ("exists", "true si el objeto ya existe en la BD."),
            ("objectType", "PROCEDURE, FUNCTION, TRIGGER o VIEW detectado."),
            ("objectName", "Nombre calificado del objeto."),
            ("definitionSql", "Definición vigente en la BD (null si no existe)."),
            ("suggestedRollbackSql", "Rollback determinístico derivado de la definición vigente (DROP + recreación), o null."),
            ("detail", "Explicación legible del resultado.")),
        ["ExplainRequest"] = Doc("Pedido del plan de ejecución de una consulta (nunca ejecuta la sentencia).",
            ("connection", "Conexión a la base (sin contraseña)."),
            ("statement", "Sentencia SELECT/WITH a explicar.")),
        ["ExplainDto"] = Doc("Plan de ejecución calculado sin ejecutar la sentencia.",
            ("supported", "false para sentencias que no son SELECT/WITH o motores sin soporte."),
            ("format", "\"json\", \"xml\" o \"text\" según el motor."),
            ("planText", "Texto/JSON/XML del plan."),
            ("detail", "Explicación legible del resultado.")),
        ["ScriptContentDto"] = Doc("Contenido de un archivo.",
            ("path", "Ruta canónica del archivo."),
            ("content", "Texto completo del archivo.")),
        ["ScriptListItemDto"] = Doc("Script listado en una carpeta local.",
            ("path", "Ruta relativa dentro de la carpeta."),
            ("name", "Nombre del archivo."),
            ("rollbackPath", "Ruta del *_VOLVER.sql emparejado, o null."),
            ("selected", "Seleccionado por defecto en el listado."),
            ("order", "Orden base en la carpeta.")),
        ["ScriptListDto"] = Doc("Listado de una carpeta permitida con sus raíces.",
            ("folder", "Ruta canónica listada."),
            ("roots", "Raíces permitidas configuradas (o las unidades locales si no hay configuración)."),
            ("scripts", "Scripts .sql con su rollback emparejado.")),
        ["ScriptDirectoryDto"] = Doc("Entrada del explorador de carpetas (hijos inmediatos).",
            ("path", "Ruta completa de la entrada."),
            ("name", "Nombre visible.")),
        ["ScriptBrowseDto"] = Doc("Navegación del árbol de carpetas permitidas.",
            ("folder", "Carpeta actual (null = raíces)."),
            ("roots", "Raíces permitidas."),
            ("parent", "Carpeta padre si también está permitida, o null."),
            ("directories", "Subcarpetas directas."),
            ("files", "Archivos .sql directos.")),
        ["ScriptContentWriteDto"] = Doc("Escritura de contenido de un .sql (siempre dentro de las raíces permitidas).",
            ("path", "Ruta del archivo .sql."),
            ("content", "Texto completo a guardar.")),
        ["SourceOptionsDto"] = Doc("Opciones del sistema de origen; cambian según el servicio (GitHub/Azure/GitLab/Git local).",
            ("owner", "Owner/organización del repo (GitHub)."),
            ("repository", "Nombre del repositorio (GitHub)."),
            ("baseRef", "Rama o ref base a comparar."),
            ("project", "Proyecto (Azure DevOps)."),
            ("host", "Host del servicio (GitLab/self-hosted)."),
            ("path", "Ruta local (Git local) o path del proyecto."),
            ("organization", "Organización (Azure DevOps).")),
        ["SourceChangesRequest"] = Doc("Pedido de conjuntos de cambios de un origen remoto.",
            ("sourceId", "Identificador del sistema (ver GET /api/sources)."),
            ("options", "Opciones según el servicio; el token vive sólo en memoria del servidor.")),
        ["SourceChangeDto"] = Doc("Un archivo cambiado dentro de un conjunto.",
            ("path", "Ruta del archivo en el origen."),
            ("content", "Contenido SQL del archivo."),
            ("kind", "Tipo de cambio (alta/modificación/borrado)."),
            ("origin", "Trazabilidad: sistema y referencia de donde salió.")),
        ["SourceChangeSetDto"] = Doc("Conjunto de cambios (PR, commit o rama) con sus archivos SQL.",
            ("id", "Identificador del conjunto."),
            ("name", "Nombre visible (título de PR, mensaje de commit…)."),
            ("origin", "Trazabilidad del conjunto."),
            ("changes", "Archivos del conjunto con su contenido.")),
        ["SourceChangesDto"] = Doc("Conjuntos de cambios disponibles en el origen.",
            ("sourceId", "Sistema consultado."),
            ("sets", "Conjuntos con sus scripts SQL.")),
        ["MaterializeSourceRequest"] = Doc("Pedido de materialización: bajar los SQL de un conjunto a una carpeta local permitida.",
            ("sourceId", "Identificador del sistema de origen."),
            ("changeId", "Id del conjunto a materializar."),
            ("outputFolder", "Carpeta destino (debe estar dentro de las raíces permitidas)."),
            ("options", "Opciones según el servicio.")),
        ["MaterializedScriptDto"] = Doc("Script materializado en disco.",
            ("path", "Ruta relativa escrita."),
            ("origin", "Origen remoto del archivo.")),
        ["MaterializedScriptsDto"] = Doc("Resultado de la materialización.",
            ("count", "Cantidad de archivos escritos."),
            ("scripts", "Archivos escritos con su origen.")),
        ["SourceConnectionDto"] = Doc("Estado de la conexión a un servicio de origen, sin secretos.",
            ("service", "github | azure | gitlab | git-local."),
            ("displayName", "Nombre visible del servicio."),
            ("status", "Estado legible de la conexión."),
            ("hasToken", "true si hay un token guardado sólo en memoria del servidor (nunca se devuelve).")),
        ["SourceConnectionRequestDto"] = Doc("Credencial a probar y guardar en memoria del servidor (nunca se persiste en disco).",
            ("token", "PAT del servicio; viaja una sola vez y queda sólo en memoria del proceso."),
            ("host", "Host alternativo (GitLab/self-hosted)."),
            ("organization", "Organización (Azure DevOps)."),
            ("path", "Ruta local (Git local).")),
        ["SourceConnectionResultDto"] = Doc("Resultado de probar una conexión de origen.",
            ("service", "Servicio probado."),
            ("detail", "Detalle legible de la prueba."),
            ("connections", "Estado actualizado de todas las conexiones.")),
        ["ProfileDto"] = Doc("Perfil de conexión guardado. Sin contraseña: la clave se resuelve en el servidor.",
            ("name", "Nombre único del perfil."),
            ("providerId", "Identificador del motor."),
            ("server", "Servidor/host."),
            ("database", "Base de datos."),
            ("authentication", "\"Integrated\" o \"UserPassword\"."),
            ("userName", "Usuario si aplica el modo UserPassword."),
            ("loginTimeoutSeconds", "Timeout de conexión en segundos."),
            ("queryTimeoutSeconds", "Timeout de consultas en segundos.")),
        ["ProjectDto"] = Doc("Proyecto de despliegue guardado (perfil + base + carpetas).",
            ("name", "Nombre único del proyecto."),
            ("connectionProfileName", "Perfil de conexión asociado."),
            ("database", "Base del proyecto."),
            ("scriptsFolder", "Carpeta de scripts del proyecto."),
            ("rollbackFolder", "Carpeta de rollbacks del proyecto."),
            ("logsFolder", "Carpeta de logs del proyecto."),
            ("enabled", "true si el proyecto está habilitado.")),
    };

    public static Task DescribeSchema(
        OpenApiSchema schema,
        OpenApiSchemaTransformerContext context,
        CancellationToken cancellationToken)
    {
        var typeName = context.JsonTypeInfo.Type.Name;
        if (Docs.TryGetValue(typeName, out var doc))
        {
            schema.Description ??= doc.Type;
            foreach (var (jsonName, text) in doc.Properties)
            {
                if (schema.Properties is not null
                    && schema.Properties.TryGetValue(jsonName, out var property)
                    && property is OpenApiSchema concrete)
                {
                    concrete.Description ??= text;
                }
            }
        }
        return Task.CompletedTask;
    }

    // UC-51: ejemplos de request por operación (operationId de WithName), para
    // que «Try it out» en Swagger arranque con un JSON realista y seguro.
    private static readonly Dictionary<string, string> RequestExamples = new()
    {
        ["TestConnection"] = """{"providerId":"sqlite","server":"localhost","database":":memory:"}""",
        ["ListJournal"] = """{"providerId":"sqlserver","server":"localhost","database":"MiBase"}""",
        ["BuildPlan"] = """{"scriptsFolder":"C:\\scripts","rollbackFolder":"C:\\scripts","dryRun":true,"selectedPaths":["01_tabla.sql","02_datos.sql"]}""",
        ["ApplyPlan"] = """{"connection":{"providerId":"sqlite","server":"localhost","database":":memory:"},"scriptsFolder":"C:\\scripts","options":{"commitPerScript":true,"stopOnFirstError":false,"rollbackSuccessfulOnFailure":true,"dryRun":false},"selectedPaths":["01_tabla.sql"]}""",
        ["RollbackScripts"] = """{"connection":{"providerId":"sqlite","server":"localhost","database":":memory:"},"scriptsFolder":"C:\\scripts","selectedPaths":["01_tabla.sql","02_datos.sql"]}""",
        ["SuggestRollback"] = """{"scriptPath":"C:\\scripts\\01_tabla.sql","providerId":"sqlite"}""",
        ["GetObjectDefinition"] = """{"connection":{"providerId":"sqlite","server":"localhost","database":":memory:"},"script":"CREATE VIEW v_clientes AS SELECT id, nombre FROM clientes;"}""",
        ["GetExplainPlan"] = """{"connection":{"providerId":"sqlite","server":"localhost","database":":memory:"},"statement":"SELECT id, nombre FROM clientes WHERE activo = 1"}""",
        ["PreviewImpact"] = """{"connection":{"providerId":"sqlite","server":"localhost","database":":memory:"},"scriptsFolder":"C:\\scripts","selectedPaths":["01_tabla.sql"]}""",
        ["UndoApplied"] = """{"connection":{"providerId":"sqlite","server":"localhost","database":":memory:"},"scriptsFolder":"C:\\scripts","journalKey":"01_tabla.sql"}""",
        ["BeginTrial"] = """{"connection":{"providerId":"sqlite","server":"localhost","database":":memory:"}}""",
        ["ExecuteInTrial"] = """{"script":"SELECT 1; SELECT id, nombre FROM clientes;"}""",
        ["ListSourceChanges"] = """{"sourceId":"github","options":{"owner":"octo","repository":"demo","baseRef":"main"}}""",
        ["MaterializeSourceChanges"] = """{"sourceId":"github","changeId":"pr-42","outputFolder":"C:\\scripts","options":{"owner":"octo","repository":"demo"}}""",
        ["TestSourceConnection"] = """{"token":"<pegar-token-desde-el-panel>"}""",
        ["SaveProfile"] = """{"name":"local","providerId":"sqlite","server":"localhost","database":":memory:","authentication":"Integrated","userName":null,"loginTimeoutSeconds":5,"queryTimeoutSeconds":600}""",
        ["SaveProject"] = """{"name":"mi-proyecto","connectionProfileName":"local","database":":memory:","scriptsFolder":"C:\\scripts","rollbackFolder":"","logsFolder":"","enabled":true}""",
        ["SaveScriptContent"] = """{"path":"C:\\scripts\\01_tabla.sql","content":"SELECT 1;"}""",
        ["SaveScriptRollback"] = """{"path":"C:\\scripts\\01_tabla.sql","content":"DROP TABLE IF EXISTS tabla;"}""",
    };

    private static readonly Dictionary<string, (string Name, string Description)[]> ParameterDocs = new()
    {
        ["ExecuteInTrial"] = [("id", "Identificador de la prueba abierta (devuelto por POST /api/trials).")],
        ["CommitTrial"] = [("id", "Identificador de la prueba abierta.")],
        ["RollbackTrial"] = [("id", "Identificador de la prueba abierta.")],
        ["TrialHeartbeat"] = [("id", "Identificador de la prueba abierta.")],
        ["GetScriptContent"] = [("path", "Ruta del .sql a leer (debe estar dentro de las raíces permitidas).")],
        ["TestSourceConnection"] = [("service", "github | azure | gitlab | git-local.")],
        ["RemoveSourceConnection"] = [("service", "github | azure | gitlab | git-local.")],
        ["DeleteProfile"] = [("name", "Nombre del perfil a eliminar.")],
        ["DeleteProject"] = [("name", "Nombre del proyecto a eliminar.")],
        ["ListLocalScripts"] = [("folder", "Carpeta local a listar (dentro de las raíces permitidas). Ejemplo: C:\\scripts.")],
        ["BrowseLocalFolders"] = [("folder", "Carpeta a explorar; omitir para listar las raíces permitidas.")],
    };

    public static Task ApplyOperation(
        OpenApiOperation operation,
        OpenApiOperationTransformerContext context,
        CancellationToken cancellationToken)
    {
        var operationId = operation.OperationId;
        if (!string.IsNullOrEmpty(operationId))
        {
            if (RequestExamples.TryGetValue(operationId, out var json)
                && operation.RequestBody?.Content is { } content
                && content.TryGetValue("application/json", out var media)
                && media is not null)
            {
                media.Example = JsonNode.Parse(json);
            }

            if (operation.Parameters is not null
                && ParameterDocs.TryGetValue(operationId, out var docs))
            {
                foreach (var parameter in operation.Parameters)
                {
                    foreach (var (name, description) in docs)
                    {
                        if (string.Equals(parameter.Name, name, StringComparison.OrdinalIgnoreCase))
                            parameter.Description = description;
                    }
                }
            }
        }
        return Task.CompletedTask;
    }
}
