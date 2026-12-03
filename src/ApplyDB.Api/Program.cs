using ApplyDB.Api;
using ApplyDB.Api.Endpoints;
using ApplyDB.Application.Services;
using ApplyDB.Application.UseCases;
using ApplyDB.Domain.Ports;
using ApplyDB.Infrastructure.Ai;
using ApplyDB.Infrastructure.Localization;
using ApplyDB.Infrastructure.Persistence;
using ApplyDB.Infrastructure.Providers;
using ApplyDB.Infrastructure.Sources;
using ApplyDB.Infrastructure.Time;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi(options =>
{
    options.AddDocumentTransformer((document, _, _) =>
    {
        document.Info.Title = "ApplyDB API";
        document.Info.Version = "v1";
        document.Info.Description =
            "Aplicador seguro de scripts multi-motor con rollback, modo prueba, " +
            "trazabilidad de origen y preview de impacto. Los secretos nunca viajan en el body.";
        return Task.CompletedTask;
    });
});

builder.Services.AddSingleton<IDbProviderResolver>(_ => DbProviderRegistry.CreateDefault());
builder.Services.AddSingleton<ISourceProviderResolver>(_ => SourceProviderRegistry.CreateDefault());
builder.Services.AddSingleton<IRollbackGeneratorResolver>(_ => RollbackGeneratorResolver.CreateDefault());
builder.Services.AddSingleton<IScriptRepository, FileSystemScriptRepository>();
builder.Services.AddSingleton<IClock, SystemClock>();
builder.Services.AddSingleton<ITextLocalizer, ResourceTextLocalizer>();
builder.Services.AddSingleton<ApiProgressReporter>();
builder.Services.AddSingleton<IProgressReporter>(sp => sp.GetRequiredService<ApiProgressReporter>());
builder.Services.AddSingleton<RollbackRunner>();
builder.Services.AddSingleton<ExecutePlan>();
builder.Services.AddSingleton<ExecuteRollback>();
builder.Services.AddSingleton<BuildExecutionPlan>();
builder.Services.AddSingleton<PreviewImpact>();
builder.Services.AddSingleton<UndoApplied>();
builder.Services.AddSingleton<TrialService>();

var app = builder.Build();

app.MapOpenApi();
app.UseSwaggerUI(options =>
{
    options.SwaggerEndpoint("/openapi/v1.json", "ApplyDB v1");
    options.RoutePrefix = "swagger";
});

app.MapApiEndpoints();

app.Run();
