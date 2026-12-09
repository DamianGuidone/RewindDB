using System.Globalization;
using RewindDB.Api;
using RewindDB.Api.Endpoints;
using RewindDB.Application.Services;
using RewindDB.Application.UseCases;
using RewindDB.Domain.Ports;
using RewindDB.Infrastructure.Ai;
using RewindDB.Infrastructure.Localization;
using RewindDB.Infrastructure.Persistence;
using RewindDB.Infrastructure.Providers;
using RewindDB.Infrastructure.Security;
using RewindDB.Infrastructure.Sources;
using RewindDB.Infrastructure.Time;

var builder = WebApplication.CreateBuilder(args);

// Los workers en segundo plano no tienen request: usan es-AR por defecto.
CultureInfo.DefaultThreadCurrentCulture = new CultureInfo("es-AR");
CultureInfo.DefaultThreadCurrentUICulture = new CultureInfo("es-AR");

builder.Services.AddOpenApi(options =>
{
    // UC-51: descripciones de esquemas DTO en Swagger (el generador no lee
    // comentarios XML; ver OpenApiDocumentation).
    options.AddSchemaTransformer(OpenApiDocumentation.DescribeSchema);
    options.AddOperationTransformer(OpenApiDocumentation.ApplyOperation);
    options.AddDocumentTransformer((document, _, _) =>
    {
        document.Info.Title = "RewindDB API";
        document.Info.Version = "v1";
        document.Info.Description =
            "Aplicador seguro de scripts multi-motor con rollback, modo prueba, " +
            "trazabilidad de origen y preview de impacto. Los secretos nunca viajan en el body.";
        document.Info.License = new Microsoft.OpenApi.OpenApiLicense
        {
            Name = "MIT License",
            Url = new Uri("https://github.com/DamianGuidone/RewindDB/blob/main/LICENSE"),
        };
        document.Tags = new HashSet<Microsoft.OpenApi.OpenApiTag>
        {
            new() { Name = "Meta", Description = "Estado general del servicio." },
            new() { Name = "Catalog", Description = "Catálogos y configuración guardada: motores, perfiles, proyectos, journal en la BD y definiciones vigentes (sólo lectura)." },
            new() { Name = "Plans", Description = "Cálculo del plan de ejecución: orden, selección y estado de rollback por archivo, sin ejecutar nada." },
            new() { Name = "Execution", Description = "Aplicación de planes y ejecución de rollbacks sobre la base destino, con journal en el servidor." },
            new() { Name = "Impact", Description = "Preview de impacto (dry-run) y undo de scripts ya aplicados." },
            new() { Name = "AI", Description = "Proveedores de IA: estado de Ollama/Gemini y sugerencia de rollback sin aplicar (requiere revisión humana)." },
            new() { Name = "Trials", Description = "Transacciones de prueba reversibles: abrir, ejecutar, confirmar o descartar; vencen por inactividad." },
            new() { Name = "Sources", Description = "Orígenes remotos de código (GitHub, Azure DevOps, GitLab, Git local): cambios, materialización y credenciales sólo en memoria." },
            new() { Name = "Scripts", Description = "Archivos .sql locales: lectura, listado, navegación y guardado siempre dentro de las raíces permitidas." },
        };
        return Task.CompletedTask;
    });
});

builder.Services.AddSingleton<IDbProviderResolver>(_ => DbProviderRegistry.CreateDefault());
builder.Services.AddSingleton<ISourceProviderResolver>(_ => SourceProviderRegistry.CreateDefault());
builder.Services.AddSingleton<IRollbackGeneratorResolver>(_ => RollbackGeneratorResolver.CreateDefault());
builder.Services.AddSingleton<IScriptRepository, FileSystemScriptRepository>();
builder.Services.AddSingleton<IClock, SystemClock>();
builder.Services.AddSingleton<ITextLocalizer, AmbientCultureTextLocalizer>();
builder.Services.AddSingleton<ApiProgressReporter>();
builder.Services.AddSingleton<IProgressReporter>(sp => sp.GetRequiredService<ApiProgressReporter>());
builder.Services.AddSingleton<BuildExecutionPlan>();
builder.Services.AddSingleton<TrialService>();
builder.Services.AddHostedService<TrialExpiryWorker>();

// UC-03/UC-36: sin AllowedRoots explícito se recorren las unidades locales
// (la API corre como proceso local); configurándolo se restringe a esas raíces.
builder.Services.AddSingleton(sp =>
    new AllowedPathPolicy(sp.GetRequiredService<IConfiguration>()
        .GetSection("RewindDB:AllowedRoots").Get<string[]>()));

// UC-11: credenciales de orígenes sólo en memoria del proceso.
builder.Services.AddSingleton<SourceCredentialStore>();
builder.Services.AddSingleton(sp => new SourceConnectionTester(
    store: sp.GetRequiredService<SourceCredentialStore>()));
builder.Services.AddSingleton<SourceProviderFactory>();
builder.Services.AddSingleton<IProjectRepository>(_ =>
    new JsonProjectRepository(Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "RewindDB")));

// Los casos de uso que toman IDbProvider se componen por request en los endpoints:
// el proveedor depende de Connection.ProviderId, no existe un IDbProvider singleton.
// Registrarlos aquí hacía que la validación de DI fallara al arrancar la API.

var app = builder.Build();

if (app.Services.GetRequiredService<AllowedPathPolicy>().UsingDefaults)
    app.Logger.LogWarning(
        "RewindDB:AllowedRoots no configurado; se recorren las unidades locales de esta máquina. Restringí con RewindDB:AllowedRoots__0 antes de exponer la API fuera de localhost.");

app.UseMiddleware<RequestCultureMiddleware>();

app.UseStaticFiles();

app.MapOpenApi();
app.UseSwaggerUI(options =>
{
    options.SwaggerEndpoint("/openapi/v1.json", "RewindDB v1");
    options.RoutePrefix = "swagger";
});

app.MapApiEndpoints();

// SPA servida por la API (UC-03). Las rutas /api/* desconocidas deben seguir
// respondiendo 404 en vez de devolver index.html.
app.Map("/api/{**path}", () => Results.NotFound());
app.MapFallbackToFile("index.html");

app.Run();
