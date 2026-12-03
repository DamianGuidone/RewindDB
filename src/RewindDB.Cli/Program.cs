using RewindDB.Application.Services;
using RewindDB.Application.UseCases;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;
using RewindDB.Infrastructure.Ai;
using RewindDB.Infrastructure.Localization;
using RewindDB.Infrastructure.Persistence;
using RewindDB.Infrastructure.Providers;
using RewindDB.Infrastructure.Sources;
using RewindDB.Infrastructure.Sources.Azure;
using RewindDB.Infrastructure.Sources.GitHub;
using RewindDB.Infrastructure.Sources.GitLab;
using RewindDB.Infrastructure.Sources.Local;
using RewindDB.Infrastructure.Time;

namespace RewindDB.Cli;

internal static class Program
{
    private static ITextLocalizer Loc = new ResourceTextLocalizer();

    private static async Task<int> Main(string[] args)
    {
        Loc = new ResourceTextLocalizer(ParseOptions(args, 0).GetValueOrDefault("culture"));

        if (args.Length == 0)
        {
            PrintUsage();
            return 1;
        }

        var command = args[0].ToLowerInvariant();
        var options = ParseOptions(args, 1);
        var registry = DbProviderRegistry.CreateDefault();
        var reporter = new ConsoleReporter(Loc);
        var clock = new SystemClock();
        var scripts = new FileSystemScriptRepository();

        try
        {
            return command switch
            {
                "help" => PrintHelp(),
                "preview" => await PreviewAsync(options),
                "undo" => await UndoAsync(options),
                "rollback-suggest" => await SuggestAsync(options),
                "providers" => ListProviders(registry),
                "plan" => await PlanAsync(options, scripts),
                "apply" => await ApplyAsync(options, registry, scripts, reporter, clock),
                "rollback" => await RollbackAsync(options, registry, scripts, reporter, clock),
                "trial" => await TrialAsync(options, registry, reporter, clock),
                "profiles" => await ProfilesAsync(options),
                "source" => await SourceAsync(args),
                _ => Unknown(command)
            };
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine(Loc.Get("ErrorPrefix", ex.Message));
            return 2;
        }
    }

    private static int PrintHelp()
    {
        PrintUsage();
        return 0;
    }

    private static int ListProviders(DbProviderRegistry registry)
    {
        foreach (var provider in registry.All.OrderBy(p => p.Id, StringComparer.OrdinalIgnoreCase))
        {
            var rollback = provider.Capabilities.SupportsTransactionalDdl ? "DDL reversible" : "DDL NO reversible";
            Console.WriteLine($"{provider.Id,-14} {provider.DisplayName,-18} {provider.Capabilities.StatementTerminator,-14} {rollback}");
            Console.WriteLine($"                 {provider.Capabilities.Notes}");
        }
        return 0;
    }

    private static async Task<int> PlanAsync(Dictionary<string, string> options, IScriptRepository scripts)
    {
        var root = await scripts.LoadAsync(
            Required(options, "scripts"),
            options.GetValueOrDefault("rollback"),
            CancellationToken.None);

        var plan = new BuildExecutionPlan().Execute(root, new ExecutionOptions(DryRun: true));
        Console.WriteLine(Loc.Get("PlanHeader", plan.Scripts.Count));
        foreach (var script in plan.Scripts)
            Console.WriteLine($"  {script.Order + 1,4}. {script.RelativePath}  rollback={script.RollbackPath ?? "-"}");
        return 0;
    }

    private static async Task<int> ApplyAsync(
        Dictionary<string, string> options,
        DbProviderRegistry registry,
        IScriptRepository scripts,
        IProgressReporter reporter,
        IClock clock)
    {
        var providerId = options.GetValueOrDefault("provider", "postgresql");
        var provider = registry.Get(providerId);
        var profile = BuildProfile(options);
        var execOptions = new ExecutionOptions(
            CommitPerScript: !options.ContainsKey("single-transaction"),
            StopOnFirstError: options.ContainsKey("stop-on-error"),
            DryRun: options.ContainsKey("dry-run"));

        if (!provider.Capabilities.SupportsTransactionalDdl && !execOptions.CommitPerScript)
            Console.WriteLine(Loc.Get("WarningSingleTransaction"));

        var root = await scripts.LoadAsync(
            Required(options, "scripts"),
            options.GetValueOrDefault("rollback"),
            CancellationToken.None);
        var plan = new BuildExecutionPlan().Execute(root, execOptions);

        var useCase = new ExecutePlan(
            provider,
            scripts,
            reporter,
            clock,
            new RollbackRunner(provider, scripts, reporter, clock, Loc),
            Loc);

        var report = await useCase.ExecuteAsync(profile, profile.Database, plan, CancellationToken.None);
        return report.Success ? 0 : 3;
    }

    private static async Task<int> RollbackAsync(
        Dictionary<string, string> options,
        DbProviderRegistry registry,
        IScriptRepository scripts,
        IProgressReporter reporter,
        IClock clock)
    {
        var provider = registry.Get(options.GetValueOrDefault("provider", "postgresql"));
        var root = await scripts.LoadAsync(
            Required(options, "scripts"),
            options.GetValueOrDefault("rollback"),
            CancellationToken.None);

        var toRollback = root.AllScripts()
            .Where(s => s.RollbackPath is not null && s.RollbackSelected)
            .ToArray();

        var useCase = new ExecuteRollback(
            provider,
            new RollbackRunner(provider, scripts, reporter, clock, Loc),
            reporter,
            clock);

        var report = await useCase.ExecuteAsync(
            BuildProfile(options),
            options.GetValueOrDefault("database", string.Empty),
            toRollback,
            CancellationToken.None);
        return report.Success ? 0 : 3;
    }

    private static async Task<int> TrialAsync(
        Dictionary<string, string> options,
        DbProviderRegistry registry,
        IProgressReporter reporter,
        IClock clock)
    {
        var providerId = options.GetValueOrDefault("provider", "sqlite");
        var profile = BuildProfile(options);
        var scriptText = options.TryGetValue("file", out var file)
            ? await File.ReadAllTextAsync(file)
            : options.GetValueOrDefault("script", string.Empty);

        if (string.IsNullOrWhiteSpace(scriptText))
            throw new ArgumentException("Usar --script \"...\" o --file <ruta>");

        var service = new TrialService(registry, clock, reporter, Loc);
        var trial = await service.BeginAsync(providerId, profile, profile.Database, CancellationToken.None);
        var results = await service.ExecuteAsync(trial.Id, scriptText, CancellationToken.None);

        foreach (var result in results)
        {
            Console.WriteLine($"> {result.Statement}");
            if (result.Error is not null)
            {
                Console.WriteLine("  " + Loc.Get("ErrorPrefix", result.Error));
                continue;
            }
            if (result.Rows is not null)
                foreach (var row in result.Rows)
                    Console.WriteLine("  " + string.Join(" | ", row.Select(v => v?.ToString() ?? "NULL")));
        }

        foreach (var warning in trial.Warnings)
            Console.WriteLine(Loc.Get("WarningPrefix", warning));

        if (options.ContainsKey("commit"))
        {
            await service.CommitAsync(trial.Id, CancellationToken.None);
            Console.WriteLine(Loc.Get("Confirmed"));
        }
        else
        {
            await service.RollbackAsync(trial.Id, CancellationToken.None);
            Console.WriteLine(Loc.Get("Discarded"));
        }
        return 0;
    }

    private static ISourceChangeProvider BuildSourceProvider(
        string subcommand, Dictionary<string, string> options)
    {
        var owner = options.TryGetValue("owner", out var o) ? o : null;
        var repository = options.TryGetValue("repo", out var r) ? r : null;
        var baseRef = options.TryGetValue("base", out var b) ? b : null;
        var project = options.TryGetValue("project", out var p) ? p : null;
        var host = options.TryGetValue("host", out var h) ? h : null;
        var path = options.TryGetValue("path", out var pathValue) ? pathValue : null;

        return subcommand switch
        {
            "azure" => new AzureShelvesetProvider(),
            "github" => new GitHubBranchProvider(
                new OctokitGitHubGateway(Environment.GetEnvironmentVariable("REWINDDB_GITHUB_TOKEN")),
                owner, repository, baseRef),
            "github-pr" => new GitHubPullRequestProvider(
                new OctokitGitHubGateway(Environment.GetEnvironmentVariable("REWINDDB_GITHUB_TOKEN")),
                owner, repository),
            "azure-pr" => new AzureGitPullRequestProvider(project: project, repository: repository),
            "gitlab" => new GitLabMergeRequestProvider(host: host, project: project),
            "git" => new LocalGitProvider(path, baseRef),
            _ => throw new ArgumentException($"Origen desconocido: {subcommand}")
        };
    }

    private static async Task<int> SourceAsync(string[] args)
    {
        var subcommand = args.Length > 1 ? args[1].ToLowerInvariant() : string.Empty;
        var registry = SourceProviderRegistry.CreateDefault();

        if (subcommand == "providers")
        {
            foreach (var sourceProvider in registry.All.OrderBy(p => p.Id, StringComparer.OrdinalIgnoreCase))
                Console.WriteLine($"{sourceProvider.Id,-20} {sourceProvider.DisplayName}");
            return 0;
        }

        string[] supported = ["azure", "github", "github-pr", "azure-pr", "gitlab", "git"];
        if (!supported.Contains(subcommand))
        {
            Console.Error.WriteLine(Loc.Get("UnknownSource"));
            return 1;
        }

        var action = args.Length > 2 && !args[2].StartsWith("--", StringComparison.Ordinal)
            ? args[2].ToLowerInvariant()
            : "list";
        var options = ParseOptions(args, 3);
        var provider = BuildSourceProvider(subcommand, options);

        if (action == "list")
        {
            foreach (var set in await provider.ListAsync(CancellationToken.None))
                Console.WriteLine($"{set.Id}  ({set.Changes.Count} cambios)");
            return 0;
        }

        if (action == "use")
        {
            var id = args.Length > 3 && !args[3].StartsWith("--", StringComparison.Ordinal)
                ? args[3]
                : throw new ArgumentException(Loc.Get("MissingId"));
            var output = Required(options, "out");
            var changeSet = await provider.GetAsync(id, CancellationToken.None);
            var scripts = await new SourceChangeMaterializer()
                .MaterializeAsync(changeSet, output, CancellationToken.None);

            Console.WriteLine(Loc.Get("ScriptsWritten", scripts.Count, output));
            foreach (var script in scripts)
                Console.WriteLine($"  {Path.GetFileName(script.RelativePath)}  origen={script.Origin}");
            Console.WriteLine(Loc.Get("NextStep", output));
            return 0;
        }

        Console.Error.WriteLine(Loc.Get("UnknownAction", action));
        return 1;
    }

    private static async Task<int> SuggestAsync(Dictionary<string, string> options)
    {
        var suggestion = await new SuggestRollback(
                RollbackGeneratorResolver.CreateDefault(),
                new FileSystemScriptRepository())
            .ExecuteAsync(
                Required(options, "script"),
                options.GetValueOrDefault("ai-provider", "ollama"),
                CancellationToken.None);

        Console.WriteLine(Loc.Get("Suggest_Header", suggestion.ProviderId, suggestion.Model));
        Console.WriteLine(suggestion.Sql);
        Console.WriteLine(Loc.Get(suggestion.CannotReverse ? "Suggest_Cannot" : "Suggest_Unverified"));
        return 0;
    }

    private static async Task<int> PreviewAsync(Dictionary<string, string> options)
    {
        var provider = DbProviderRegistry.CreateDefault()
            .Get(options.GetValueOrDefault("provider", "postgresql"));
        var scripts = new FileSystemScriptRepository();
        var root = await scripts.LoadAsync(
            Required(options, "scripts"), options.GetValueOrDefault("rollback"), CancellationToken.None);
        var plan = new BuildExecutionPlan().Execute(root, new ExecutionOptions(DryRun: true));
        var profile = BuildProfile(options);

        var report = await new PreviewImpact(provider, scripts, Loc)
            .ExecuteAsync(profile, profile.Database, plan.Scripts, CancellationToken.None);

        Console.WriteLine(Loc.Get("Preview_Header", report.Items.Count, report.TotalWarnings));
        foreach (var item in report.Items)
        {
            Console.WriteLine($"  [{item.Category,-5}] {item.ScriptName}: {item.Statement}");
            Console.WriteLine($"          rows={item.EstimatedRows?.ToString() ?? "?"} reversible={item.Reversible}");
            foreach (var warning in item.Warnings)
                Console.WriteLine("          " + Loc.Get("WarningPrefix", warning));
        }
        return report.TotalWarnings == 0 ? 0 : 4;
    }

    private static async Task<int> UndoAsync(Dictionary<string, string> options)
    {
        var provider = DbProviderRegistry.CreateDefault()
            .Get(options.GetValueOrDefault("provider", "postgresql"));
        var scripts = new FileSystemScriptRepository();
        var key = Required(options, "journal");
        var root = await scripts.LoadAsync(
            Required(options, "scripts"), options.GetValueOrDefault("rollback"), CancellationToken.None);

        var applied = root.AllScripts()
            .FirstOrDefault(s => string.Equals(s.RelativePath, key, StringComparison.OrdinalIgnoreCase));
        if (applied is null)
            throw new InvalidOperationException(Loc.Get("Undo_NotFound", key));

        var profile = BuildProfile(options);
        var useCase = new UndoApplied(
            provider, scripts, new ConsoleReporter(Loc), new SystemClock(), Loc);
        var report = await useCase.ExecuteAsync(
            profile, profile.Database, applied, CancellationToken.None);

        Console.WriteLine($"rollback-ok={report.Success}");
        return report.Success ? 0 : 3;
    }

    private static async Task<int> ProfilesAsync(Dictionary<string, string> options)
    {
        var folder = options.GetValueOrDefault("folder", DefaultSettingsFolder());
        var repository = new JsonProjectRepository(folder);

        Console.WriteLine(Loc.Get("ProfilesHeader"));
        foreach (var profile in await repository.LoadProfilesAsync(CancellationToken.None))
            Console.WriteLine($"  {profile.Name,-20} {profile.ProviderId,-14} {profile.Server}");

        Console.WriteLine(Loc.Get("ProjectsHeader"));
        foreach (var project in await repository.LoadProjectsAsync(CancellationToken.None))
            Console.WriteLine($"  {project.Name,-20} {project.ConnectionProfileName,-20} {project.ScriptsFolder}");
        return 0;
    }

    private static ConnectionProfile BuildProfile(Dictionary<string, string> options)
    {
        var hasUser = options.ContainsKey("user");
        return new ConnectionProfile(
            options.GetValueOrDefault("name", "cli"),
            options.GetValueOrDefault("provider", "postgresql"),
            options.GetValueOrDefault("server", "localhost"))
        {
            Database = options.GetValueOrDefault("database", string.Empty),
            Authentication = hasUser ? AuthenticationMode.UserPassword : AuthenticationMode.Integrated,
            UserName = options.TryGetValue("user", out var user) ? user : null,
            Encrypt = !options.ContainsKey("no-encrypt"),
            TrustServerCertificate = !options.ContainsKey("no-trust"),
            LoginTimeoutSeconds = int.Parse(options.GetValueOrDefault("login-timeout", "5")),
            QueryTimeoutSeconds = int.Parse(options.GetValueOrDefault("query-timeout", "600"))
        };
    }

    private static string DefaultSettingsFolder() =>
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "RewindDB");

    private static string Required(Dictionary<string, string> options, string key) =>
        options.TryGetValue(key, out var value)
            ? value
            : throw new ArgumentException(Loc.Get("MissingOption", key));

    private static Dictionary<string, string> ParseOptions(string[] args, int start)
    {
        var result = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        for (var i = start; i < args.Length; i++)
        {
            if (!args[i].StartsWith("--", StringComparison.Ordinal))
                continue;

            var key = args[i][2..];
            var value = i + 1 < args.Length && !args[i + 1].StartsWith("--", StringComparison.Ordinal)
                ? args[++i]
                : "true";
            result[key] = value;
        }
        return result;
    }

    private static int Unknown(string command)
    {
        Console.Error.WriteLine(Loc.Get("UnknownCommand", command));
        PrintUsage();
        return 1;
    }

    private static void PrintUsage()
    {
        Console.WriteLine(Loc.Get("Usage"));
        Console.WriteLine(Loc.Get("Usage_Preview"));
        Console.WriteLine(Loc.Get("Usage_Undo"));
        Console.WriteLine(Loc.Get("Usage_Suggest"));
    }
}
