using RewindDB.Application.Services;
using RewindDB.Application.UseCases;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;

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
            .Produces<HealthDto>();

        app.MapGet("/api/engines", (IDbProviderResolver resolver) =>
                Results.Ok(resolver.All.Select(ToDto).ToArray()))
            .WithName("ListEngines")
            .WithTags("Catalog")
            .WithSummary("Motores de base de datos soportados y sus capacidades")
            .Produces<EngineDto[]>();

        app.MapGet("/api/sources", (ISourceProviderResolver resolver) =>
                Results.Ok(resolver.All.Select(p => new SourceDto(p.Id, p.DisplayName)).ToArray()))
            .WithName("ListSources")
            .WithTags("Catalog")
            .WithSummary("Sistemas de origen de código soportados")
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
                    var plan = builder.Execute(
                        root, new ExecutionOptions(DryRun: request.DryRun));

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
            .Produces<PlanDto>();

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
                    var plan = builder.Execute(root, new ExecutionOptions(
                        options.CommitPerScript,
                        options.StopOnFirstError,
                        options.RollbackSuccessfulOnFailure,
                        options.DryRun));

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
            .Produces<ExecutionResultDto>();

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
            .Produces<ExecutionResultDto>();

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
            .Produces<SuggestDto>();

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
                    var plan = builder.Execute(root, new ExecutionOptions(DryRun: true));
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
            .Produces<ImpactReportDto>();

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
            .Produces<ExecutionResultDto>();

        app.MapPost("/api/trials", async (
                TrialStartRequest request,
                TrialService trials) =>
            {
                try
                {
                    var profile = ToProfile(request.Connection);
                    var trial = await trials.BeginAsync(
                        profile.ProviderId, profile, profile.Database, CancellationToken.None);
                    return Results.Ok(new TrialDto(
                        trial.Id, trial.ProviderId, trial.DdlRollbackSafe, trial.Warnings));
                }
                catch (Exception ex)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("BeginTrial")
            .WithTags("Trials")
            .WithSummary("Abre una transacción de prueba")
            .Produces<TrialDto>();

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
                            r.Statement, r.Elapsed.TotalSeconds, r.Error, r.Rows)).ToArray(),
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
            .Produces<TrialResultDto>();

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
            .Produces<TrialStatusDto>();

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
            .Produces<TrialStatusDto>();

        return app;
    }

    private static EngineDto ToDto(IDbProvider provider) => new(
        provider.Id,
        provider.DisplayName,
        provider.Capabilities.SupportsTransactionalDdl,
        provider.Capabilities.SupportsSavepoints,
        provider.Capabilities.StatementTerminator,
        provider.Capabilities.Notes);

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
        report.Executed, report.Errors, report.Elapsed.TotalSeconds, report.Success, messages);
}
