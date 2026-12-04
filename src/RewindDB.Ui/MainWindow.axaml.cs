using System.Text.RegularExpressions;
using Avalonia.Controls;
using Avalonia.Controls.Documents;
using Avalonia.Controls.Shapes;
using Avalonia.Media;
using RewindDB.Application.Services;
using RewindDB.Application.UseCases;
using RewindDB.Domain.Entities;
using RewindDB.Domain.Ports;
using IOPath = System.IO.Path;

namespace RewindDB.Ui;

public partial class MainWindow : Window
{
    private readonly UiDependencies _deps;
    private readonly TrialService _trials;
    private readonly UiProgressReporter _reporter;

    private readonly List<ScriptFile> _plan = [];
    private ExecutionPlan? _applyPlan;
    private ScriptFile? _selected;
    private string? _trialId;
    private bool _closingHandled;

    public MainWindow(UiDependencies deps)
    {
        InitializeComponent();

        _deps = deps;
        _reporter = new UiProgressReporter(AppendResult, deps.Text);
        _trials = new TrialService(deps.Engines, deps.Clock, _reporter, deps.Text);

        SourceCombo.ItemsSource = deps.Sources.All.Select(p => p.Id).ToArray();
        EngineCombo.ItemsSource = deps.Engines.All.Select(p => p.Id).ToArray();
        SourceCombo.SelectedIndex = 0;
        EngineCombo.SelectedIndex = 0;

        LightButton.Click += (_, _) => SelectTheme(ThemeMode.Light);
        DarkButton.Click += (_, _) => SelectTheme(ThemeMode.Dark);
        ContrastButton.Click += (_, _) => SelectTheme(ThemeMode.HighContrast);
        LanguageButton.Click += (_, _) =>
        {
            deps.Text.Switch(deps.Text.Culture == "en" ? "es-AR" : "en");
            Refresh();
        };

        ListButton.Click += async (_, _) => await Safe(ListSources);
        SourceList.DoubleTapped += async (_, _) => await Safe(LoadSource);
        LoadFolderButton.Click += async (_, _) => await Safe(LoadFolder);
        PlanList.SelectionChanged += async (_, _) => await Safe(ShowSelected);
        PreviewButton.Click += async (_, _) => await Safe(ShowPreview);
        ApplyButton.Click += async (_, _) => await Safe(ApplyPlan);
        SuggestButton.Click += async (_, _) => await Safe(Suggest);
        TrialButton.Click += async (_, _) => await Safe(RunTrial);
        CommitButton.Click += async (_, _) => await Safe(() => FinishTrial(commit: true));
        DiscardButton.Click += async (_, _) => await Safe(() => FinishTrial(commit: false));
        Closing += OnClosing;

        Refresh();
    }

    private async void OnClosing(object? sender, WindowClosingEventArgs e)
    {
        if (_closingHandled || _trialId is null)
            return;

        // Nunca cerrar con una transacción de prueba abierta.
        e.Cancel = true;
        _closingHandled = true;
        await Safe(() => _trials.RollbackAllAsync(CancellationToken.None));
        _trialId = null;
        Close();
    }

    private async Task Safe(Func<Task> action)
    {
        try { await action(); }
        catch (Exception ex) { AppendResult(_deps.Text.Get("UiError", ex.Message)); }
    }

    private void AppendResult(string message) => ResultBox.Text += message + Environment.NewLine;

    private void SelectTheme(ThemeMode mode)
    {
        App.Themes.Set(mode);
        Refresh();
    }

    private void Refresh()
    {
        var text = _deps.Text;
        TitleText.Text = text.Get("UiTitle");
        ThemeLabel.Text = $"{text.Get("UiTheme")}: {App.Themes.Current}";
        LightButton.Content = text.Get("UiLight");
        DarkButton.Content = text.Get("UiDark");
        ContrastButton.Content = text.Get("UiHighContrast");
        LanguageButton.Content = text.Get("UiLanguage") + ": " + text.Culture;

        SourceLabel.Text = text.Get("UiSource");
        PlanLabel.Text = text.Get("UiPlan");
        ConnectionLabel.Text = text.Get("UiConnection");
        EditorLabel.Text = text.Get("UiEditor");
        TrialLabel.Text = text.Get("UiTrial");
        FolderLabel.Text = text.Get("UiFolder");
        ResultLabel.Text = text.Get("UiResult");
        ListButton.Content = text.Get("UiList");
        LoadFolderButton.Content = text.Get("UiLoadFolder");
        PreviewButton.Content = text.Get("UiPreview");
        ApplyButton.Content = text.Get("UiApply");
        SuggestButton.Content = text.Get("UiSuggest");
        TrialButton.Content = text.Get("UiTrialRun");
        CommitButton.Content = text.Get("UiCommit");
        DiscardButton.Content = text.Get("UiDiscard");
        ServerBox.PlaceholderText = text.Get("UiServer");
        DatabaseBox.PlaceholderText = text.Get("UiDatabase");
        UserBox.PlaceholderText = text.Get("UiUser");
    }

    private ConnectionProfile Profile()
    {
        var id = EngineCombo.SelectedItem as string ?? _deps.Engines.All.First().Id;
        var database = DatabaseBox.Text?.Trim();
        if (string.IsNullOrWhiteSpace(database) && id is "sqlite" or "duckdb")
            database = ":memory:";
        var user = UserBox.Text?.Trim();

        return new ConnectionProfile("gui", id, string.IsNullOrWhiteSpace(ServerBox.Text) ? "localhost" : ServerBox.Text!)
        {
            Database = database ?? string.Empty,
            Authentication = string.IsNullOrWhiteSpace(user)
                ? AuthenticationMode.Integrated
                : AuthenticationMode.UserPassword,
            UserName = string.IsNullOrWhiteSpace(user) ? null : user
        };
    }

    private async Task ListSources()
    {
        var id = SourceCombo.SelectedItem as string ?? _deps.Sources.All.First().Id;
        var sets = await _deps.Sources.Get(id).ListAsync(CancellationToken.None);
        SourceList.ItemsSource = sets.Select(s => s.Id).ToArray();
        AppendResult(_deps.Text.Get("UiDone"));
    }

    private async Task LoadSource()
    {
        var sourceId = SourceList.SelectedItem as string;
        if (string.IsNullOrWhiteSpace(sourceId))
        {
            AppendResult(_deps.Text.Get("UiNoSelection"));
            return;
        }

        var id = SourceCombo.SelectedItem as string ?? _deps.Sources.All.First().Id;
        var set = await _deps.Sources.Get(id).GetAsync(sourceId, CancellationToken.None);
        var folder = IOPath.Combine(IOPath.GetTempPath(), "rewind-gui-" + Guid.NewGuid().ToString("N"));
        await new SourceChangeMaterializer().MaterializeAsync(set, folder, CancellationToken.None);
        FolderBox.Text = folder;
        await LoadFolder();
    }

    private async Task LoadFolder()
    {
        var folder = FolderBox.Text?.Trim();
        if (string.IsNullOrWhiteSpace(folder))
        {
            AppendResult(_deps.Text.Get("UiNoSelection"));
            return;
        }

        var root = await _deps.Scripts.LoadAsync(folder, null, CancellationToken.None);

        // El plan de Apply es real: DryRun: false y commit por script.
        _applyPlan = new BuildExecutionPlan().Execute(root, new ExecutionOptions(CommitPerScript: true));
        _plan.Clear();
        _plan.AddRange(_applyPlan.Scripts);
        PlanList.ItemsSource = _plan
            .Select((script, index) => $"{index + 1,3}. {IOPath.GetFileName(script.RelativePath)}")
            .ToArray();
        if (_plan.Count > 0)
            PlanList.SelectedIndex = 0;
        AppendResult($"{_deps.Text.Get("UiDone")} — {_plan.Count}");
    }

    private async Task ShowSelected()
    {
        var index = PlanList.SelectedIndex;
        if (index < 0 || index >= _plan.Count)
            return;

        _selected = _plan[index];
        ScriptEditor.Text = await _deps.Scripts.ReadAsync(_selected, CancellationToken.None);
        RollbackEditor.Text = _selected.RollbackPath is null
            ? string.Empty
            : await _deps.Scripts.ReadAsync(new ScriptFile(_selected.RollbackPath), CancellationToken.None);

        RenderHighlight(ScriptEditor.Text ?? string.Empty, Profile().ProviderId);
        RenderMinimap(ScriptEditor.Text ?? string.Empty, RollbackEditor.Text ?? string.Empty);
    }

    private void RenderHighlight(string sql, string providerId)
    {
        HighlightBox.Inlines?.Clear();
        if (string.IsNullOrWhiteSpace(sql))
            return;

        var keywords = _deps.Engines.Get(providerId).Keywords;
        var accent = new SolidColorBrush(Color.Parse("#38BDF8"));
        var plain = new SolidColorBrush(Color.Parse("#94A6BD"));

        foreach (var part in Regex.Split(sql, @"(\s+|[(),;])"))
        {
            if (string.IsNullOrEmpty(part))
                continue;

            var run = new Run(part) { Foreground = plain };
            if (keywords.Any(k => string.Equals(k, part.Trim(), StringComparison.OrdinalIgnoreCase)))
                run.Foreground = accent;
            HighlightBox.Inlines?.Add(run);
        }
    }

    private void RenderMinimap(string left, string right)
    {
        Minimap.Children.Clear();
        var a = left.Split('\n');
        var b = right.Split('\n');
        var changed = new SolidColorBrush(Color.Parse("#F87171"));
        var same = new SolidColorBrush(Color.Parse("#4ADE80"));

        for (var i = 0; i < Math.Max(a.Length, b.Length); i++)
        {
            var differs = i >= a.Length || i >= b.Length ||
                          !string.Equals(a[i], b[i], StringComparison.Ordinal);
            var rect = new Rectangle
            {
                Width = Math.Clamp((a.ElementAtOrDefault(i)?.Length ?? 0) / 2, 4, 20),
                Height = 2,
                Fill = differs ? changed : same
            };
            Canvas.SetLeft(rect, 4);
            Canvas.SetTop(rect, 4 + i * 3);
            Minimap.Children.Add(rect);
        }
    }

    private async Task ShowPreview()
    {
        if (_plan.Count == 0)
        {
            AppendResult(_deps.Text.Get("UiNoSelection"));
            return;
        }

        var profile = Profile();
        var report = await new PreviewImpact(_deps.Engines.Get(profile.ProviderId), _deps.Scripts, _deps.Text)
            .ExecuteAsync(profile, profile.Database, _plan, CancellationToken.None);

        AppendResult(_deps.Text.Get("Preview_Header", report.Items.Count, report.TotalWarnings));
        foreach (var item in report.Items)
        {
            AppendResult($"  [{item.Category}] {item.ScriptName}: {item.Statement}");
            AppendResult($"      rows={item.EstimatedRows?.ToString() ?? "?"} reversible={item.Reversible}");
            foreach (var warning in item.Warnings)
                AppendResult("      " + _deps.Text.Get("WarningPrefix", warning));
        }
    }

    private async Task ApplyPlan()
    {
        if (_applyPlan is null)
        {
            AppendResult(_deps.Text.Get("UiNoSelection"));
            return;
        }

        var profile = Profile();
        var provider = _deps.Engines.Get(profile.ProviderId);
        var runner = new RollbackRunner(provider, _deps.Scripts, _reporter, _deps.Clock, _deps.Text);

        // El reporter ya escribe el resumen localizado; no se duplica aquí.
        await new ExecutePlan(provider, _deps.Scripts, _reporter, _deps.Clock, runner, _deps.Text)
            .ExecuteAsync(profile, profile.Database, _applyPlan, CancellationToken.None);
    }

    private async Task Suggest()
    {
        if (_selected is null)
        {
            AppendResult(_deps.Text.Get("UiNoSelection"));
            return;
        }

        var generatorId = _deps.Generators.All.FirstOrDefault()?.Id ?? "ollama";
        var suggestion = await new SuggestRollback(_deps.Generators, _deps.Scripts)
            .ExecuteAsync(_selected.RelativePath, generatorId, CancellationToken.None);

        AppendResult(_deps.Text.Get("Suggest_Header", suggestion.ProviderId, suggestion.Model));
        AppendResult(suggestion.Sql);
        AppendResult(_deps.Text.Get("Suggest_Unverified"));
    }

    private async Task RunTrial()
    {
        var profile = Profile();
        var trial = await _trials.BeginAsync(profile.ProviderId, profile, profile.Database, CancellationToken.None);
        _trialId = trial.Id;

        var results = await _trials.ExecuteAsync(
            _trialId, TrialScriptBox.Text ?? string.Empty, CancellationToken.None);

        // El reporter ya muestra el estado de cada sentencia; acá sólo se agregan las filas.
        foreach (var result in results)
        {
            if (result.Rows is null)
                continue;
            foreach (var row in result.Rows)
                AppendResult("  " + string.Join(" | ", row.Select(v => v?.ToString() ?? "NULL")));
        }

        foreach (var warning in trial.Warnings)
            AppendResult(_deps.Text.Get("WarningPrefix", warning));

        AppendResult(_deps.Text.Get("UiTrialOpen"));
    }

    private async Task FinishTrial(bool commit)
    {
        if (_trialId is null)
        {
            AppendResult(_deps.Text.Get("UiTrialNone"));
            return;
        }

        var trialId = _trialId;
        _trialId = null;

        if (commit)
            await _trials.CommitAsync(trialId, CancellationToken.None);
        else
            await _trials.RollbackAsync(trialId, CancellationToken.None);
    }
}
