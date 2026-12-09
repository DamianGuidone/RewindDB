using Microsoft.AspNetCore.Mvc;
using RewindDB.Application.Services;
using RewindDB.Application.UseCases;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;
using RewindDB.Infrastructure.Providers;
using RewindDB.Infrastructure.Security;
using RewindDB.Infrastructure.Sources;

namespace RewindDB.Api.Endpoints;

public static class ApiEndpoints
{
    public static WebApplication MapApiEndpoints(this WebApplication app)
    {
        app.MapGet("/api/health", (IDbProviderResolver engines, ISourceProviderResolver sources) =>
                Results.Ok(new HealthDto("ok", engines.All.Count, sources.All.Count)))
            .WithName("Health")
            .WithTags("Meta")
            .WithSummary("Estado del servicio y cantidad de proveedores")
            .WithDescription("Devuelve el estado del servicio y cuántos motores y orígenes tiene registrados. No toca ninguna base de datos.")
            .Produces<HealthDto>();

        app.MapGet("/api/engines", (IDbProviderResolver resolver) =>
                Results.Ok(resolver.All.Select(ToDto).ToArray()))
            .WithName("ListEngines")
            .WithTags("Catalog")
            .WithSummary("Motores de base de datos soportados y sus capacidades")
            .WithDescription("Lista los motores disponibles con su identificador (providerId), capacidades de DDL transaccional/savepoints, terminador de sentencia y palabras clave para el editor.")
            .Produces<EngineDto[]>();

        // UC-18: prueba de conexión sin ejecutar SQL del usuario (sin password en el body).
        app.MapPost("/api/connections/test", async (
                ConnectionDto request,
                IDbProviderResolver engines,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var provider = engines.Get(request.ProviderId);
                    await using var session = await provider.OpenAsync(
                        ToProfile(request), request.Database, cancellationToken);
                    await session.VerifyAsync(cancellationToken);
                    return Results.Ok(new ConnectionTestResultDto(
                        provider.Id,
                        provider.DisplayName,
                        provider.Capabilities.SupportsTransactionalDdl,
                        $"{provider.DisplayName} OK"));
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("TestConnection")
            .WithTags("Catalog")
            .WithSummary("Abre y verifica la conexión contra el motor, sin ejecutar SQL del usuario")
            .WithDescription("Abre una sesión contra el motor y la verifica. El body nunca lleva contraseña: la clave se resuelve en el servidor desde variables de entorno. 400 si el motor no existe o la conexión falla.")
            .Produces<ConnectionTestResultDto>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest);

        // UC-25: journal del servidor para la conexión pedida (sólo lectura).
        app.MapPost("/api/journal/list", async (
                ConnectionDto request,
                IDbProviderResolver engines,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var provider = engines.Get(request.ProviderId);
                    await using var session = await provider.OpenAsync(
                        ToProfile(request), request.Database, cancellationToken);
                    await session.VerifyAsync(cancellationToken);
                    var entries = await session.ListJournalAsync(cancellationToken);
                    return Results.Ok(new JournalListDto(
                        entries.Select(e => new JournalEntryDto(e.ScriptKey, e.AppliedAt)).ToArray()));
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("ListJournal")
            .WithTags("Catalog")
            .WithSummary("Lista las entradas del journal en la base destino para la conexión pedida")
            .WithDescription("Abre la conexión pedida, la verifica y lista las entradas del journal del servidor en esa base (sólo lectura). 400 si el motor no existe o la conexión falla.")
            .Produces<JournalListDto>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest);

        app.MapGet("/api/sources", (ISourceProviderResolver resolver) =>
                Results.Ok(resolver.All.Select(p => new SourceDto(p.Id, p.DisplayName)).ToArray()))
            .WithName("ListSources")
            .WithTags("Catalog")
            .WithSummary("Sistemas de origen de código soportados")
            .WithDescription("Lista los sistemas de origen disponibles (GitHub, Azure DevOps, GitLab, Git local) con su identificador (sourceId).")
            .Produces<SourceDto[]>();

        app.MapPost("/api/plans", async (
                PlanRequest request,
                IScriptRepository repository,
                BuildExecutionPlan builder) =>
            {
                try
                {
                    var root = await repository.LoadAsync(
                        request.ScriptsFolder, request.RollbackFolder, CancellationToken.None);
                    ApplySelection(root, request.SelectedPaths);
                    var plan = builder.Execute(
                        root, new ExecutionOptions(DryRun: request.DryRun),
                        orderedPaths: request.SelectedPaths);

                    var scripts = plan.Scripts.Select(s => new ScriptDto(
                        s.Order, s.RelativePath, s.Selected, s.RollbackPath, s.Origin)).ToArray();
                    return Results.Ok(new PlanDto(scripts.Length, scripts));
                }
                catch (Exception ex)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("BuildPlan")
            .WithTags("Plans")
            .WithSummary("Calcula el orden de scripts y sus rollbacks sin ejecutarlos")
            .WithDescription("Lee los .sql de la carpeta (y sus *_VOLVER.sql emparejados), aplica la selección y el orden elegidos por el usuario y devuelve la secuencia con el estado de rollback de cada archivo. No ejecuta nada. 400 si las carpetas no existen o están fuera de las raíces permitidas.")
            .Produces<PlanDto>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest);

        app.MapPost("/api/apply", async (
                ApplyRequest request,
                IDbProviderResolver resolver,
                IScriptRepository repository,
                BuildExecutionPlan builder,
                ApiProgressReporter reporter,
                IClock clock,
                ITextLocalizer text) =>
            {
                try
                {
                    reporter.Clear();
                    var provider = resolver.Get(request.Connection.ProviderId);
                    var runner = new RollbackRunner(provider, repository, reporter, clock, text);
                    var executor = new ExecutePlan(provider, repository, reporter, clock, runner, text);
                    var options = request.Options ?? new ExecutionOptionsDto();
                    var root = await repository.LoadAsync(
                        request.ScriptsFolder, request.RollbackFolder, CancellationToken.None);
                    ApplySelection(root, request.SelectedPaths);
                    var plan = builder.Execute(root, new ExecutionOptions(
                        options.CommitPerScript,
                        options.StopOnFirstError,
                        options.RollbackSuccessfulOnFailure,
                        options.DryRun), orderedPaths: request.SelectedPaths);

                    var profile = ToProfile(request.Connection);
                    var report = await executor.ExecuteAsync(
                        profile, profile.Database, plan, CancellationToken.None);
                    return Results.Ok(ToDto(report, reporter.Messages));
                }
                catch (Exception ex)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("ApplyPlan")
            .WithTags("Execution")
            .WithSummary("Aplica el plan con commit por script o transacción única")
            .WithDescription("Ejecuta los scripts del plan sobre la base destino respetando opciones (commit por script o transacción única, corte ante error, rollback de lo ya aplicado si algo falla) y escribe el journal en el servidor. La contraseña nunca viaja en el body. 400 si el motor no existe, las carpetas son inválidas o la conexión falla.")
            .Produces<ExecutionResultDto>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest);

        app.MapPost("/api/rollback", async (
                RollbackRequest request,
                IDbProviderResolver resolver,
                IScriptRepository repository,
                ApiProgressReporter reporter,
                IClock clock,
                ITextLocalizer text) =>
            {
                try
                {
                    reporter.Clear();
                    var provider = resolver.Get(request.Connection.ProviderId);
                    var runner = new RollbackRunner(provider, repository, reporter, clock, text);
                    var executor = new ExecuteRollback(provider, runner, reporter, clock);
                    var root = await repository.LoadAsync(
                        request.ScriptsFolder, request.RollbackFolder, CancellationToken.None);
                    var scripts = root.AllScripts()
                        .Where(s => s.RollbackPath is not null && s.RollbackSelected)
                        .ToArray();
                    if (request.SelectedPaths is { Count: > 0 })
                    {
                        // UC-35: misma secuencia que apply; el runner la invierte.
                        var positions = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
                        for (var i = 0; i < request.SelectedPaths.Count; i++)
                        {
                            positions.TryAdd(request.SelectedPaths[i], i);
                        }

                        scripts = scripts
                            .OrderBy(s => positions.TryGetValue(s.RelativePath, out var index) ? index : int.MaxValue)
                            .ToArray();
                    }
                    var profile = ToProfile(request.Connection);
                    var report = await executor.ExecuteAsync(
                        profile, profile.Database, scripts, CancellationToken.None);
                    return Results.Ok(ToDto(report, reporter.Messages));
                }
                catch (Exception ex)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("RollbackScripts")
            .WithTags("Execution")
            .WithSummary("Ejecuta los rollbacks emparejados en orden inverso")
            .WithDescription("Corre los *_VOLVER.sql emparejados de los scripts seleccionados en orden inverso a la secuencia elegida, y limpia sus entradas del journal. 400 si el motor no existe, las carpetas son inválidas o la conexión falla.")
            .Produces<ExecutionResultDto>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest);

        app.MapPost("/api/rollback-suggest", async (
                SuggestRequest request,
                IRollbackGeneratorResolver generators,
                IScriptRepository scripts) =>
            {
                try
                {
                    var suggestion = await new SuggestRollback(generators, scripts)
                        .ExecuteAsync(request.ScriptPath, request.ProviderId, CancellationToken.None);
                    return Results.Ok(new SuggestDto(
                        suggestion.Sql, suggestion.ProviderId, suggestion.Model,
                        suggestion.IsVerified, suggestion.CannotReverse, suggestion.Notes));
                }
                catch (Exception ex)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("SuggestRollback")
            .WithTags("AI")
            .WithSummary("Sugiere un rollback sin aplicarlo; requiere revisión humana")
            .WithDescription("Pide a un proveedor de IA (Ollama/Gemini configurados en el servidor) un rollback borrador para el script. Nunca lo aplica ni lo guarda: el usuario lo revisa y lo persiste a mano. 400 si el script no existe o no hay proveedor disponible.")
            .Produces<SuggestDto>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest);

        // UC-30: definición vigente en la BD (sólo lectura) + rollback autogenerado.
        // No usa VerifyAsync: comparar nunca crea el journal ni ejecuta el script.
        app.MapPost("/api/object-definition", async (
                ObjectDefinitionRequest request,
                IDbProviderResolver engines,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var parsed = ObjectCatalog.Parse(request.Script ?? string.Empty);
                    if (parsed is null)
                    {
                        return Results.Ok(new ObjectDefinitionDto(
                            false, false, null, null, null, null,
                            "No se detectó un CREATE/ALTER de PROCEDURE, FUNCTION, TRIGGER o VIEW en el script."));
                    }

                    var providerId = request.Connection.ProviderId;
                    var query = ObjectCatalog.BuildDefinitionQuery(providerId, parsed);
                    if (query is null)
                    {
                        return Results.Ok(new ObjectDefinitionDto(
                            false, false, parsed.ObjectType, parsed.QualifiedName, null, null,
                            $"El motor {providerId} no soporta traer la definición de {parsed.ObjectType} en esta versión; usá la sugerencia con IA o escribí el rollback a mano."));
                    }

                    var provider = engines.Get(providerId);
                    await using var session = await provider.OpenAsync(
                        ToProfile(request.Connection), request.Connection.Database, cancellationToken);
                    var rows = await session.QueryAsync(query, cancellationToken);
                    var definition = ObjectCatalog.ComposeDefinition(providerId, parsed, rows);
                    var exists = !string.IsNullOrWhiteSpace(definition);
                    return Results.Ok(new ObjectDefinitionDto(
                        true,
                        exists,
                        parsed.ObjectType,
                        parsed.QualifiedName,
                        definition,
                        ObjectCatalog.BuildRollback(providerId, parsed, definition),
                        exists
                            ? "La definición vigente está en la BD: compará el script contra ella."
                            : "El objeto no existe en la BD: el script lo crea nuevo."));
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("GetObjectDefinition")
            .WithTags("Catalog")
            .WithSummary("Trae la definición vigente del objeto del script y sugiere su rollback (sólo lectura)")
            .WithDescription("Detecta el CREATE/ALTER PROCEDURE/FUNCTION/TRIGGER/VIEW del script, consulta su definición vigente en la BD (sin ejecutar el script ni crear journal) y deriva el rollback determinístico (DROP + recreación) desde esa definición. Si el objeto no existe, el rollback sugerido es su DROP. 400 si la conexión falla.")
            .Produces<ObjectDefinitionDto>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest);

        // UC-31: plan de ejecución sin ejecutar la sentencia (sólo SELECT/WITH).
        app.MapPost("/api/explain", async (
                ExplainRequest request,
                IDbProviderResolver engines,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var statement = request.Statement ?? string.Empty;
                    if (!ExplainPlanner.IsReadOnlyStatement(statement))
                    {
                        return Results.Ok(new ExplainDto(
                            false, null, null,
                            "El plan sólo se calcula para sentencias SELECT/WITH: así nunca se ejecuta SQL del usuario."));
                    }

                    var providerId = request.Connection.ProviderId;
                    var plan = ExplainPlanner.Build(providerId, statement);
                    if (plan is null)
                    {
                        return Results.Ok(new ExplainDto(
                            false, null, null,
                            $"El motor {providerId} no soporta planes de ejecución en esta versión."));
                    }

                    var provider = engines.Get(providerId);
                    await using var session = await provider.OpenAsync(
                        ToProfile(request.Connection), request.Connection.Database, cancellationToken);
                    try
                    {
                        foreach (var prefix in plan.PrefixQueries)
                        {
                            await session.QueryAsync(prefix, cancellationToken);
                        }

                        var result = await session.QueryWithColumnsAsync(plan.MainQuery, cancellationToken);
                        var planText = plan.Format switch
                        {
                            "text" => string.Join("\n", result.Rows.Select(
                                row => string.Join(" | ", row.Select(cell => cell?.ToString() ?? string.Empty)))),
                            _ => result.Rows.FirstOrDefault()?.FirstOrDefault()?.ToString(),
                        };
                        return Results.Ok(new ExplainDto(
                            true,
                            plan.Format,
                            planText,
                            "Plan calculado sin ejecutar la sentencia."));
                    }
                    finally
                    {
                        foreach (var suffix in plan.SuffixQueries)
                        {
                            try { await session.QueryAsync(suffix, cancellationToken); }
                            catch (Exception) { /* apagar SHOWPLAN es best-effort: la sesión se cierra igual */ }
                        }
                    }
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("GetExplainPlan")
            .WithTags("Catalog")
            .WithSummary("Calcula el plan de ejecución de un SELECT/WITH sin ejecutarlo")
            .WithDescription("Calcula el plan de ejecución (EXPLAIN/EXPLAIN QUERY PLAN/SHOWPLAN según el motor) únicamente para sentencias SELECT/WITH: así nunca se ejecuta SQL del usuario. Para el resto devuelve supported=false con el detalle. 400 si la conexión falla.")
            .Produces<ExplainDto>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest);

        // UC-23: estado de proveedores IA sin ejecutar ninguna sugerencia.
        app.MapGet("/api/ai/status", async (CancellationToken cancellationToken) =>
            {
                var ollamaEndpoint = (Environment.GetEnvironmentVariable("REWINDDB_OLLAMA_ENDPOINT")
                    ?? "http://localhost:11434").TrimEnd('/');
                var ollamaModel = Environment.GetEnvironmentVariable("REWINDDB_OLLAMA_MODEL") ?? "llama3.2";
                var ollamaOk = false;
                try
                {
                    using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(2));
                    using var probe = await new HttpClient { Timeout = TimeSpan.FromSeconds(2) }
                        .GetAsync($"{ollamaEndpoint}/api/version", timeout.Token);
                    ollamaOk = probe.IsSuccessStatusCode;
                }
                catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
                {
                    ollamaOk = false;
                }

                var geminiKey = Environment.GetEnvironmentVariable("REWINDDB_AI_KEY");
                var geminiModel = Environment.GetEnvironmentVariable("REWINDDB_AI_MODEL") ?? "gemini-2.5-flash";
                var providers = new[]
                {
                    new AiProviderStatusDto("ollama", ollamaOk, ollamaOk ? ollamaModel : ollamaEndpoint),
                    new AiProviderStatusDto("gemini", !string.IsNullOrWhiteSpace(geminiKey),
                        string.IsNullOrWhiteSpace(geminiKey) ? "REWINDDB_AI_KEY" : geminiModel),
                };
                return Results.Ok(new AiStatusDto(providers));
            })
            .WithName("GetAiStatus")
            .WithTags("AI")
            .WithSummary("Estado de los proveedores de IA (Ollama alcanzable, Gemini con key), sin secretos")
            .WithDescription("Informa si Ollama responde (endpoint/modelo por variables de entorno) y si Gemini tiene clave configurada. Nunca devuelve secretos; no genera ninguna sugerencia.")
            .Produces<AiStatusDto>();

        app.MapPost("/api/preview", async (
                PreviewRequest request,
                IDbProviderResolver resolver,
                IScriptRepository repository,
                BuildExecutionPlan builder,
                ITextLocalizer text) =>
            {
                try
                {
                    var provider = resolver.Get(request.Connection.ProviderId);
                    var preview = new PreviewImpact(provider, repository, text);
                    var root = await repository.LoadAsync(
                        request.ScriptsFolder, request.RollbackFolder, CancellationToken.None);
                    ApplySelection(root, request.SelectedPaths);
                    var plan = builder.Execute(
                        root, new ExecutionOptions(DryRun: true),
                        orderedPaths: request.SelectedPaths);
                    var profile = ToProfile(request.Connection);
                    var report = await preview.ExecuteAsync(
                        profile, profile.Database, plan.Scripts, CancellationToken.None);

                    var items = report.Items.Select(i => new ImpactItemDto(
                        i.ScriptName, i.Statement, i.Category.ToString(),
                        i.Reversible, i.EstimatedRows, i.Warnings)).ToArray();
                    return Results.Ok(new ImpactReportDto(
                        items.Length, report.TotalWarnings, items));
                }
                catch (Exception ex)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("PreviewImpact")
            .WithTags("Impact")
            .WithSummary("Estima impacto y avisos sin ejecutar escrituras")
            .WithDescription("Analiza el plan en dry-run y estima el impacto por sentencia (categoría, reversibilidad, filas estimadas y avisos) sin escribir en la base. 400 si el motor no existe o las carpetas son inválidas.")
            .Produces<ImpactReportDto>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest);

        app.MapPost("/api/undo", async (
                UndoRequest request,
                IDbProviderResolver resolver,
                IScriptRepository repository,
                ApiProgressReporter reporter,
                IClock clock,
                ITextLocalizer text) =>
            {
                try
                {
                    reporter.Clear();
                    var provider = resolver.Get(request.Connection.ProviderId);
                    var undo = new UndoApplied(provider, repository, reporter, clock, text);
                    var root = await repository.LoadAsync(
                        request.ScriptsFolder, request.RollbackFolder, CancellationToken.None);
                    var applied = root.AllScripts().FirstOrDefault(s =>
                        string.Equals(s.RelativePath, request.JournalKey, StringComparison.OrdinalIgnoreCase));
                    if (applied is null)
                        return Results.NotFound($"Script no encontrado: {request.JournalKey}");

                    var profile = ToProfile(request.Connection);
                    var report = await undo.ExecuteAsync(
                        profile, profile.Database, applied, CancellationToken.None);
                    return Results.Ok(ToDto(report, reporter.Messages));
                }
                catch (Exception ex)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("UndoApplied")
            .WithTags("Impact")
            .WithSummary("Deshace un script aplicado y borra su entrada del journal")
            .WithDescription("Ejecuta el rollback emparejado de un único script ya aplicado y borra su entrada del journal. 404 si el script no está entre los archivos de la carpeta; 400 si la conexión o el motor fallan.")
            .Produces<ExecutionResultDto>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest)
            .Produces<ProblemDetails>(StatusCodes.Status404NotFound);

        app.MapPost("/api/trials", async (
                TrialStartRequest request,
                TrialService trials,
                IConfiguration configuration) =>
            {
                try
                {
                    var profile = ToProfile(request.Connection);
                    var trial = await trials.BeginAsync(
                        profile.ProviderId, profile, profile.Database, CancellationToken.None);
                    var idleTimeout = TimeSpan.FromMinutes(
                        configuration.GetValue("RewindDB:TrialIdleMinutes", 5));
                    return Results.Ok(new TrialDto(
                        trial.Id, trial.ProviderId, trial.DdlRollbackSafe, trial.Warnings,
                        trial.LastActivityAt.Add(idleTimeout)));
                }
                catch (Exception ex)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("BeginTrial")
            .WithTags("Trials")
            .WithSummary("Abre una transacción de prueba")
            .WithDescription("Abre una transacción reversible sobre la conexión pedida y devuelve su id y vencimiento. La prueba expira por inactividad (TTL) y el servidor la revierte sola. 400 si la conexión falla.")
            .Produces<TrialDto>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest);

        app.MapPost("/api/trials/{id}/execute", async (
                string id,
                TrialExecuteRequest request,
                TrialService trials) =>
            {
                try
                {
                    var results = await trials.ExecuteAsync(id, request.Script, CancellationToken.None);
                    var trial = trials.Get(id);
                    return Results.Ok(new TrialResultDto(
                        results.Select(r => new TrialStatementDto(
                            r.Statement, r.Elapsed.TotalSeconds, r.Error, r.Rows, r.Columns)).ToArray(),
                        trial.Warnings));
                }
                catch (KeyNotFoundException)
                {
                    return Results.NotFound($"Prueba no encontrada: {id}");
                }
                catch (Exception ex)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("ExecuteInTrial")
            .WithTags("Trials")
            .WithSummary("Ejecuta sentencias en la prueba y devuelve filas de consultas")
            .WithDescription("Ejecuta el SQL dentro de la transacción de prueba, sentencia por sentencia, y devuelve por cada una duración, error (si hubo) y —para consultas— filas con sus nombres reales de columna. Nada se confirma hasta /commit. 404 si la prueba no existe o expiró; 400 ante otros errores.")
            .Produces<TrialResultDto>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest)
            .Produces<ProblemDetails>(StatusCodes.Status404NotFound);

        app.MapPost("/api/trials/{id}/commit", async (string id, TrialService trials) =>
            {
                try
                {
                    await trials.CommitAsync(id, CancellationToken.None);
                    return Results.Ok(new TrialStatusDto(id, "committed"));
                }
                catch (KeyNotFoundException)
                {
                    return Results.NotFound($"Prueba no encontrada: {id}");
                }
            })
            .WithName("CommitTrial")
            .WithTags("Trials")
            .WithSummary("Confirma la transacción de prueba")
            .WithDescription("Confirma (COMMIT) la transacción de prueba: los cambios quedan en la base y la prueba se cierra. 404 si la prueba no existe o expiró.")
            .Produces<TrialStatusDto>()
            .Produces<ProblemDetails>(StatusCodes.Status404NotFound);

        app.MapPost("/api/trials/{id}/rollback", async (string id, TrialService trials) =>
            {
                try
                {
                    await trials.RollbackAsync(id, CancellationToken.None);
                    return Results.Ok(new TrialStatusDto(id, "rolled back"));
                }
                catch (KeyNotFoundException)
                {
                    return Results.NotFound($"Prueba no encontrada: {id}");
                }
            })
            .WithName("RollbackTrial")
            .WithTags("Trials")
            .WithSummary("Descarta la transacción de prueba")
            .WithDescription("Revierte (ROLLBACK) la transacción de prueba sin tocar la base y cierra la prueba. 404 si la prueba no existe o expiró.")
            .Produces<TrialStatusDto>()
            .Produces<ProblemDetails>(StatusCodes.Status404NotFound);

        // ---- UC-03, Fase 3: endpoints lectores y ciclo de vida de trials ----

        app.MapGet("/api/scripts/content", async (
                string? path,
                AllowedPathPolicy policy,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var canonical = policy.Require(path, ".sql");
                    if (!File.Exists(canonical))
                        return Results.NotFound($"Script no encontrado: {canonical}");

                    var content = await File.ReadAllTextAsync(canonical, cancellationToken);
                    return Results.Ok(new ScriptContentDto(canonical, content));
                }
                catch (Exception ex) when (ex is ArgumentException or UnauthorizedAccessException)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("GetScriptContent")
            .WithTags("Scripts")
            .WithSummary("Lee un archivo .sql dentro de las raíces permitidas")
            .WithDescription("Devuelve la ruta canónica y el contenido de un .sql que esté dentro de las raíces permitidas (RewindDB:AllowedRoots o las unidades locales). 404 si el archivo no existe; 400 si la ruta está fuera de las raíces o no es .sql.")
            .Produces<ScriptContentDto>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest)
            .Produces<ProblemDetails>(StatusCodes.Status404NotFound);

        app.MapPost("/api/sources/changes", async (
                SourceChangesRequest request,
                SourceProviderFactory factory,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var provider = factory.Create(request.SourceId, ToOptions(request.Options));
                    var sets = await provider.ListAsync(cancellationToken);
                    var details = new List<SourceChangeSetDto>();
                    foreach (var set in sets)
                    {
                        var full = set.Changes.Count == 0
                            ? await provider.GetAsync(set.Id, cancellationToken)
                            : set;
                        details.Add(ToDto(full));
                    }

                    return Results.Ok(new SourceChangesDto(provider.Id, details));
                }
                catch (Exception ex)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("ListSourceChanges")
            .WithTags("Sources")
            .WithSummary("Lista conjuntos de cambios con sus scripts SQL y su origen")
            .WithDescription("Lista los conjuntos de cambios del origen (PRs, commits o ramas según el servicio) con el contenido SQL de cada archivo y su trazabilidad de origen. El token, si hace falta, vive sólo en memoria del servidor. 400 si el origen o las opciones son inválidas.")
            .Produces<SourceChangesDto>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest);

        app.MapPost("/api/sources/materialize", async (
                MaterializeSourceRequest request,
                SourceProviderFactory factory,
                AllowedPathPolicy policy,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var provider = factory.Create(request.SourceId, ToOptions(request.Options));
                    var changeSet = await provider.GetAsync(request.ChangeId, cancellationToken);
                    var folder = policy.Require(request.OutputFolder);
                    var scripts = await new SourceChangeMaterializer()
                        .MaterializeAsync(changeSet, folder, cancellationToken);
                    var items = scripts.Select(s => new MaterializedScriptDto(
                        s.RelativePath, s.Origin ?? string.Empty)).ToArray();
                    return Results.Ok(new MaterializedScriptsDto(items.Length, items));
                }
                catch (Exception ex)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("MaterializeSourceChanges")
            .WithTags("Sources")
            .WithSummary("Materializa los cambios SQL de un conjunto en carpetas permitidas")
            .WithDescription("Descarga los .sql de un conjunto de cambios y los escribe en la carpeta destino, que debe estar dentro de las raíces permitidas, conservando la trazabilidad de origen en cada archivo. 400 si el conjunto no existe o la carpeta no está permitida.")
            .Produces<MaterializedScriptsDto>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest);

        // UC-11: conexiones a servicios de origen (tokens sólo en memoria del servidor).
        app.MapGet("/api/sources/connections", (SourceCredentialStore store) =>
                Results.Ok(ToConnectionDtos(store)))
            .WithName("ListSourceConnections")
            .WithTags("Sources")
            .WithSummary("Estado de las conexiones a GitHub/Azure/GitLab/Git local, sin secretos")
            .WithDescription("Estado de cada servicio de origen: si hay token en memoria del proceso (hasToken) y su estado legible. El token nunca se devuelve.")
            .Produces<SourceConnectionDto[]>();

        app.MapPost("/api/sources/connections/{service}", async (
                string service,
                SourceConnectionRequestDto request,
                SourceCredentialStore store,
                SourceConnectionTester tester,
                CancellationToken cancellationToken) =>
            {
                var normalized = service.ToLowerInvariant();
                if (normalized is not ("github" or "azure" or "gitlab" or "git-local"))
                    return Results.BadRequest($"Servicio desconocido: {service}");

                try
                {
                    var detail = await tester.TestAsync(new SourceConnectionProbe(
                        normalized, request.Token, request.Host, request.Organization, request.Path),
                        cancellationToken);
                    if (normalized != "git-local" && !string.IsNullOrWhiteSpace(request.Token))
                        store.Set(normalized, request.Token);
                    return Results.Ok(new SourceConnectionResultDto(normalized, detail, ToConnectionDtos(store)));
                }
                catch (Exception ex) when (ex is InvalidOperationException or ArgumentException)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("TestSourceConnection")
            .WithTags("Sources")
            .WithSummary("Prueba la conexión a un servicio y, si el token es válido, lo deja en memoria del servidor")
            .WithDescription("Valida la credencial contra el servicio (github | azure | gitlab | git-local) y, si es válida y no es Git local, la guarda sólo en la memoria del proceso para las próximas llamadas. Nunca se persiste en disco. 400 si el servicio no existe o la credencial es inválida.")
            .Produces<SourceConnectionResultDto>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest);

        app.MapDelete("/api/sources/connections/{service}", (string service, SourceCredentialStore store) =>
            {
                var normalized = service.ToLowerInvariant();
                if (normalized is not ("github" or "azure" or "gitlab" or "git-local"))
                    return Results.BadRequest($"Servicio desconocido: {service}");
                store.Remove(normalized);
                return Results.Ok(ToConnectionDtos(store));
            })
            .WithName("RemoveSourceConnection")
            .WithTags("Sources")
            .WithSummary("Quita el token de la sesión del servidor para un servicio")
            .WithDescription("Borra el token del servicio de la memoria del proceso y devuelve el estado actualizado de todas las conexiones. 400 si el servicio no existe.")
            .Produces<SourceConnectionDto[]>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest);

        app.MapGet("/api/profiles", async (
                IProjectRepository repository,
                CancellationToken cancellationToken) =>
            {
                var profiles = await repository.LoadProfilesAsync(cancellationToken);
                return Results.Ok(profiles.Select(p => new ProfileDto(
                    p.Name, p.ProviderId, p.Server, p.Database, p.Authentication.ToString(),
                    p.UserName, p.LoginTimeoutSeconds, p.QueryTimeoutSeconds)).ToArray());
            })
            .WithName("ListProfiles")
            .WithTags("Catalog")
            .WithSummary("Perfiles guardados, sin contraseñas")
            .WithDescription("Lista los perfiles de conexión guardados en el servidor, sin contraseñas: la clave se resuelve en el servidor desde variables de entorno.")
            .Produces<ProfileDto[]>();

        app.MapGet("/api/projects", async (
                IProjectRepository repository,
                CancellationToken cancellationToken) =>
            {
                var projects = await repository.LoadProjectsAsync(cancellationToken);
                return Results.Ok(projects.Select(p => new ProjectDto(
                    p.Name, p.ConnectionProfileName, p.Database, p.ScriptsFolder,
                    p.RollbackFolder, p.LogsFolder, p.Enabled)).ToArray());
            })
            .WithName("ListProjects")
            .WithTags("Catalog")
            .WithSummary("Proyectos de despliegue guardados")
            .WithDescription("Lista los proyectos de despliegue guardados (perfil asociado, base y carpetas de scripts/rollback/logs).")
            .Produces<ProjectDto[]>();

        // UC-09: gestión de perfiles y proyectos (sin contraseñas).
        app.MapPost("/api/profiles", async (
                ProfileDto request,
                IDbProviderResolver engines,
                IProjectRepository repository,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    _ = engines.Get(request.ProviderId);
                    var profiles = (await repository.LoadProfilesAsync(cancellationToken)).ToList();
                    profiles.RemoveAll(p => string.Equals(p.Name, request.Name, StringComparison.OrdinalIgnoreCase));
                    profiles.Add(ToProfileEntity(request));
                    await repository.SaveProfilesAsync(profiles, cancellationToken);
                    return Results.Ok(profiles.OrderBy(p => p.Name).Select(ToDto).ToArray());
                }
                catch (Exception ex) when (ex is ArgumentException or InvalidOperationException)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("SaveProfile")
            .WithTags("Catalog")
            .WithSummary("Guarda o actualiza un perfil por nombre, sin contraseña")
            .WithDescription("Guarda el perfil (reemplaza otro del mismo nombre) y devuelve la lista completa ordenada. Sin contraseña: la clave vive en variables de entorno del servidor. 400 si el perfil no tiene nombre o el motor no existe.")
            .Produces<ProfileDto[]>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest);

        app.MapDelete("/api/profiles/{name}", async (
                string name,
                IProjectRepository repository,
                CancellationToken cancellationToken) =>
            {
                var profiles = (await repository.LoadProfilesAsync(cancellationToken)).ToList();
                profiles.RemoveAll(p => string.Equals(p.Name, name, StringComparison.OrdinalIgnoreCase));
                await repository.SaveProfilesAsync(profiles, cancellationToken);
                return Results.Ok(profiles.Select(ToDto).ToArray());
            })
            .WithName("DeleteProfile")
            .WithTags("Catalog")
            .WithSummary("Elimina un perfil guardado")
            .WithDescription("Elimina el perfil del nombre indicado (si no existe, no cambia nada) y devuelve la lista actualizada.")
            .Produces<ProfileDto[]>();

        app.MapPost("/api/projects", async (
                ProjectDto request,
                IProjectRepository repository,
                CancellationToken cancellationToken) =>
            {
                if (string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.ScriptsFolder))
                    return Results.BadRequest("El proyecto necesita nombre y carpeta de scripts.");

                var projects = (await repository.LoadProjectsAsync(cancellationToken)).ToList();
                projects.RemoveAll(p => string.Equals(p.Name, request.Name, StringComparison.OrdinalIgnoreCase));
                projects.Add(new DeploymentProject(request.Name)
                {
                    ConnectionProfileName = request.ConnectionProfileName ?? string.Empty,
                    Database = request.Database ?? string.Empty,
                    ScriptsFolder = request.ScriptsFolder,
                    RollbackFolder = request.RollbackFolder ?? string.Empty,
                    LogsFolder = request.LogsFolder ?? string.Empty,
                    Enabled = request.Enabled
                });
                await repository.SaveProjectsAsync(projects, cancellationToken);
                return Results.Ok(projects.OrderBy(p => p.Name).Select(ToProjectDto).ToArray());
            })
            .WithName("SaveProject")
            .WithTags("Catalog")
            .WithSummary("Guarda o actualiza un proyecto por nombre")
            .WithDescription("Guarda el proyecto (reemplaza otro del mismo nombre) y devuelve la lista completa ordenada. 400 si falta el nombre o la carpeta de scripts.")
            .Produces<ProjectDto[]>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest);

        app.MapDelete("/api/projects/{name}", async (
                string name,
                IProjectRepository repository,
                CancellationToken cancellationToken) =>
            {
                var projects = (await repository.LoadProjectsAsync(cancellationToken)).ToList();
                projects.RemoveAll(p => string.Equals(p.Name, name, StringComparison.OrdinalIgnoreCase));
                await repository.SaveProjectsAsync(projects, cancellationToken);
                return Results.Ok(projects.Select(ToProjectDto).ToArray());
            })
            .WithName("DeleteProject")
            .WithTags("Catalog")
            .WithSummary("Elimina un proyecto guardado")
            .WithDescription("Elimina el proyecto del nombre indicado (si no existe, no cambia nada) y devuelve la lista actualizada.")
            .Produces<ProjectDto[]>();

        app.MapPost("/api/trials/{id}/heartbeat", (string id, TrialService trials, ITextLocalizer text) =>
            {
                try
                {
                    trials.Touch(id);
                    return Results.Ok(new TrialStatusDto(id, "active"));
                }
                catch (Exception ex) when (ex is KeyNotFoundException or InvalidOperationException)
                {
                    return Results.NotFound(text.Get("Trial_NotFound", id));
                }
            })
            .WithName("TrialHeartbeat")
            .WithTags("Trials")
            .WithSummary("Renueva el TTL de una prueba abierta")
            .WithDescription("Renueva la ventana de inactividad de la prueba (heartbeat): sin latidos, el servidor la revierte al vencer. 404 si la prueba no existe o ya expiró.")
            .Produces<TrialStatusDto>()
            .Produces<ProblemDetails>(StatusCodes.Status404NotFound);

        // ---- UC-04: origen local y guardado controlado de scripts ----

        app.MapGet("/api/scripts/list", async (
                string? folder,
                AllowedPathPolicy policy,
                IScriptRepository repository,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var canonical = policy.Require(folder);
                    if (!Directory.Exists(canonical))
                        return Results.NotFound($"Carpeta no encontrada: {canonical}");

                    var root = await repository.LoadAsync(canonical, null, cancellationToken);
                    var scripts = root.AllScripts()
                        .Select(s => new ScriptListItemDto(
                            s.RelativePath, s.Name, s.RollbackPath, s.Selected, s.Order))
                        .ToArray();
                    return Results.Ok(new ScriptListDto(canonical, policy.Roots.ToArray(), scripts));
                }
                catch (Exception ex) when (ex is ArgumentException or UnauthorizedAccessException)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("ListLocalScripts")
            .WithTags("Scripts")
            .WithSummary("Lista los .sql de una carpeta local permitida y sus rollbacks")
            .WithDescription("Lista recursiva de los .sql de la carpeta con su *_VOLVER.sql emparejado, más las raíces permitidas vigentes. 404 si la carpeta no existe; 400 si está fuera de las raíces permitidas.")
            .Produces<ScriptListDto>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest)
            .Produces<ProblemDetails>(StatusCodes.Status404NotFound);

        // UC-10: árbol de carpetas (hijos inmediatos) sólo dentro de las raíces permitidas.
        app.MapGet("/api/scripts/browse", (string? folder, AllowedPathPolicy policy) =>
            {
                try
                {
                    if (string.IsNullOrWhiteSpace(folder))
                    {
                        var roots = policy.Roots.ToArray();
                        return Results.Ok(new ScriptBrowseDto(
                            null, roots, null,
                            roots.Select(root => new ScriptDirectoryDto(root, DirectoryName(root))).ToArray(),
                            []));
                    }

                    var canonical = policy.Require(folder);
                    if (!Directory.Exists(canonical))
                        return Results.NotFound($"Carpeta no encontrada: {canonical}");

                    var parent = Directory.GetParent(canonical)?.FullName;
                    if (parent is not null && !policy.IsAllowed(parent)) parent = null;

                    var directories = Directory.EnumerateDirectories(canonical)
                        .Select(path => new ScriptDirectoryDto(TrimPath(path), DirectoryName(path)))
                        .OrderBy(d => d.Name, StringComparer.OrdinalIgnoreCase)
                        .ToArray();
                    var files = Directory.EnumerateFiles(canonical, "*.sql")
                        .Select(path => new ScriptDirectoryDto(TrimPath(path), DirectoryName(path)))
                        .OrderBy(f => f.Name, StringComparer.OrdinalIgnoreCase)
                        .ToArray();
                    return Results.Ok(new ScriptBrowseDto(
                        canonical, policy.Roots.ToArray(), parent is null ? null : TrimPath(parent), directories, files));
                }
                catch (Exception ex) when (ex is ArgumentException or UnauthorizedAccessException)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("BrowseLocalFolders")
            .WithTags("Scripts")
            .WithSummary("Explora las carpetas permitidas (hijos inmediatos) para elegir una carpeta de scripts")
            .WithDescription("Navegación del árbol dentro de las raíces permitidas: sin folder devuelve las raíces; con folder, sus subcarpetas y .sql directos más el padre si también está permitido. 404 si la carpeta no existe; 400 si está fuera de las raíces.")
            .Produces<ScriptBrowseDto>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest)
            .Produces<ProblemDetails>(StatusCodes.Status404NotFound);

        app.MapPut("/api/scripts/content", async (
                ScriptContentWriteDto request,
                AllowedPathPolicy policy,
                IScriptRepository repository,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var path = policy.Require(request.Path, ".sql");
                    // UC-19: crear si no existe, siempre que el directorio padre exista y esté permitido.
                    if (!Directory.Exists(Path.GetDirectoryName(path)))
                        return Results.NotFound($"Carpeta no encontrada: {Path.GetDirectoryName(path)}");

                    await repository.SaveAsync(new ScriptFile(path), request.Content, cancellationToken);
                    return Results.Ok(new ScriptContentDto(path, request.Content));
                }
                catch (Exception ex) when (ex is ArgumentException or UnauthorizedAccessException)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("SaveScriptContent")
            .WithTags("Scripts")
            .WithSummary("Guarda el contenido de un .sql dentro de las raíces permitidas")
            .WithDescription("Escribe el .sql completo (lo crea si no existe, siempre que su carpeta padre exista y esté permitida) y devuelve la ruta canónica con el contenido guardado. 404 si falta la carpeta padre; 400 si la ruta está fuera de las raíces o no es .sql.")
            .Produces<ScriptContentDto>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest)
            .Produces<ProblemDetails>(StatusCodes.Status404NotFound);

        app.MapPut("/api/scripts/rollback", async (
                ScriptContentWriteDto request,
                AllowedPathPolicy policy,
                IScriptRepository repository,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var path = policy.Require(request.Path, ".sql");
                    if (!File.Exists(path))
                        return Results.NotFound($"Script no encontrado: {path}");

                    var rollback = await repository.CreateRollbackAsync(
                        new ScriptFile(path), request.Content, cancellationToken);
                    return Results.Ok(new ScriptContentDto(rollback, request.Content));
                }
                catch (Exception ex) when (ex is ArgumentException or UnauthorizedAccessException)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("SaveScriptRollback")
            .WithTags("Scripts")
            .WithSummary("Crea o actualiza el rollback _VOLVER.sql junto al script")
            .WithDescription("Guarda el contenido como rollback (*_VOLVER.sql) junto al script indicado, que debe existir. Devuelve la ruta del rollback creado/actualizado. 404 si el script no existe; 400 si la ruta está fuera de las raíces o no es .sql.")
            .Produces<ScriptContentDto>()
            .Produces<ProblemDetails>(StatusCodes.Status400BadRequest)
            .Produces<ProblemDetails>(StatusCodes.Status404NotFound);

        return app;
    }

    /// <summary>
    /// UC-04: si la SPA envía una selección, sólo esos scripts entran en el plan.
    /// Las rutas son las canónicas devueltas por /api/scripts/list.
    /// </summary>
    private static void ApplySelection(ScriptGroup root, IReadOnlyList<string>? selectedPaths)
    {
        if (selectedPaths is null) return;
        var selected = new HashSet<string>(selectedPaths, StringComparer.OrdinalIgnoreCase);
        foreach (var script in root.AllScripts())
            script.Selected = selected.Contains(script.RelativePath);
    }

    private static SourceProviderOptions ToOptions(SourceOptionsDto? dto) => dto is null
        ? new SourceProviderOptions()
        : new SourceProviderOptions(
            dto.Owner, dto.Repository, dto.BaseRef, dto.Project, dto.Host, dto.Path, dto.Organization);

    private static SourceChangeSetDto ToDto(SourceChangeSet set) => new(
        set.Id,
        set.Name,
        set.Origin,
        set.Changes.Select(c => new SourceChangeDto(
            c.Path, c.Content, c.Kind.ToString(), c.Origin)).ToArray());

    private static EngineDto ToDto(IDbProvider provider) => new(
        provider.Id,
        provider.DisplayName,
        provider.Capabilities.SupportsTransactionalDdl,
        provider.Capabilities.SupportsSavepoints,
        provider.Capabilities.StatementTerminator,
        provider.Capabilities.Notes,
        provider.Keywords);

    private static ProfileDto ToDto(ConnectionProfile profile) => new(
        profile.Name, profile.ProviderId, profile.Server, profile.Database,
        profile.Authentication.ToString(), profile.UserName,
        profile.LoginTimeoutSeconds, profile.QueryTimeoutSeconds);

    private static ProjectDto ToProjectDto(DeploymentProject project) => new(
        project.Name, project.ConnectionProfileName, project.Database,
        project.ScriptsFolder, project.RollbackFolder, project.LogsFolder, project.Enabled);

    private static SourceConnectionDto[] ToConnectionDtos(SourceCredentialStore store) =>
        new (string Service, string DisplayName)[]
        {
            ("github", "GitHub"),
            ("azure", "Azure DevOps"),
            ("gitlab", "GitLab"),
            ("git-local", "Git local")
        }.Select(item => item.Service == "git-local"
            ? new SourceConnectionDto(item.Service, item.DisplayName, "local", false)
            : new SourceConnectionDto(item.Service, item.DisplayName,
                store.GetStatus(item.Service), store.GetStatus(item.Service) != "none"))
        .ToArray();

    private static string TrimPath(string path)
    {
        var root = Path.GetPathRoot(path);
        return root is not null && path.Length > root.Length
            ? path.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar)
            : path;
    }

    private static string DirectoryName(string path)
    {
        var name = Path.GetFileName(TrimPath(path));
        return string.IsNullOrEmpty(name) ? TrimPath(path) : name;
    }

    private static ConnectionProfile ToProfileEntity(ProfileDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Name))
            throw new ArgumentException("El perfil necesita un nombre.");
        if (string.IsNullOrWhiteSpace(dto.Server) || string.IsNullOrWhiteSpace(dto.Database))
            throw new ArgumentException("El perfil necesita servidor y base de datos.");

        return new ConnectionProfile(dto.Name.Trim(), dto.ProviderId, dto.Server)
        {
            Database = dto.Database,
            Authentication = Enum.TryParse<AuthenticationMode>(dto.Authentication, ignoreCase: true, out var mode)
                ? mode
                : AuthenticationMode.Integrated,
            UserName = dto.UserName,
            LoginTimeoutSeconds = dto.LoginTimeoutSeconds,
            QueryTimeoutSeconds = dto.QueryTimeoutSeconds
        };
    }

    private static ConnectionProfile ToProfile(ConnectionDto dto) => new(
        dto.ProviderId, dto.ProviderId, dto.Server)
    {
        Database = dto.Database,
        Authentication = string.IsNullOrWhiteSpace(dto.UserName)
            ? AuthenticationMode.Integrated
            : AuthenticationMode.UserPassword,
        UserName = dto.UserName,
        LoginTimeoutSeconds = dto.LoginTimeoutSeconds,
        QueryTimeoutSeconds = dto.QueryTimeoutSeconds
    };

    private static ExecutionResultDto ToDto(ExecutionReport report, IReadOnlyList<string> messages) => new(
        report.Executed, report.Errors, report.Elapsed.TotalSeconds, report.Success, messages,
        report.Results.Select(r => new ScriptResultDto(
            r.Name, r.Status.ToString(), r.Elapsed.TotalSeconds, r.Message)).ToArray());
}
