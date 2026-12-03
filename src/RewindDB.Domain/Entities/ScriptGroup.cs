namespace RewindDB.Domain.Entities;

/// <summary>
/// Grupo de scripts con subgrupos. Reproduce el árbol del ScriptGroup original.
/// </summary>
public sealed class ScriptGroup
{
    private readonly List<ScriptGroup> _subgroups = [];
    private readonly List<ScriptFile> _scripts = [];

    public ScriptGroup(string name, string relativePath, int order = 0)
    {
        Name = name;
        RelativePath = relativePath;
        Order = order;
    }

    public string Name { get; set; }
    public string RelativePath { get; }
    public int Order { get; set; }
    public IReadOnlyList<ScriptGroup> Subgroups => _subgroups;
    public IReadOnlyList<ScriptFile> Scripts => _scripts;

    public void AddSubgroup(ScriptGroup group) => _subgroups.Add(group);

    public void AddScript(ScriptFile script) => _scripts.Add(script);

    public IEnumerable<ScriptFile> AllScripts()
    {
        foreach (var script in _scripts.OrderBy(s => s.Order))
            yield return script;

        foreach (var group in _subgroups.OrderBy(g => g.Order))
            foreach (var script in group.AllScripts())
                yield return script;
    }

    public IEnumerable<ScriptFile> CheckedScripts() => AllScripts().Where(s => s.Selected);

    public int Count() => AllScripts().Count();

    public void CheckAll() => SetChecked(true);

    public void UncheckAll() => SetChecked(false);

    public void Invert() => SetChecked(null);

    public void ResetStatus()
    {
        foreach (var script in AllScripts())
            script.Reset();
    }

    private void SetChecked(bool? value)
    {
        foreach (var script in AllScripts())
            script.Selected = value ?? !script.Selected;
    }
}
