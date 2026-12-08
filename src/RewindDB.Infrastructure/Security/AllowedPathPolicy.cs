namespace RewindDB.Infrastructure.Security;

/// <summary>
/// Política de rutas permitidas para las operaciones de archivos de la Fase 3 (UC-03).
/// Resuelve cada ruta a su forma canónica y la compara por prefijo de directorio
/// contra las raíces configuradas. En Windows la comparación es insensible a
/// mayúsculas; en otros sistemas es exacta.
/// </summary>
public sealed class AllowedPathPolicy
{
    private static readonly StringComparer RootComparer = OperatingSystem.IsWindows()
        ? StringComparer.OrdinalIgnoreCase
        : StringComparer.Ordinal;

    private readonly StringComparison _comparison = OperatingSystem.IsWindows()
        ? StringComparison.OrdinalIgnoreCase
        : StringComparison.Ordinal;

    private readonly string[] _roots;

    /// <summary>
    /// Si no se configuran raíces explícitas se recorre la máquina local:
    /// unidades fijas (o la raíz del filesystem fuera de Windows), directorio
    /// de trabajo y temporal (UC-36). La API corre como proceso local del
    /// usuario; para restringir, configurar raíces explícitas.
    /// <see cref="UsingDefaults"/> permite avisar en logs.
    /// </summary>
    public AllowedPathPolicy(IEnumerable<string>? roots = null)
    {
        var configured = roots?
            .Where(r => !string.IsNullOrWhiteSpace(r))
            .ToArray() ?? [];

        UsingDefaults = configured.Length == 0;
        _roots = (UsingDefaults ? DefaultRoots() : configured)
            .Select(Canonicalize)
            .Distinct(RootComparer)
            .ToArray();
    }

    private static string[] DefaultRoots()
    {
        var roots = new List<string> { Directory.GetCurrentDirectory(), Path.GetTempPath() };
        if (OperatingSystem.IsWindows())
        {
            foreach (var drive in DriveInfo.GetDrives())
            {
                if (drive.IsReady && drive.DriveType == DriveType.Fixed)
                {
                    roots.Add(drive.RootDirectory.FullName);
                }
            }
        }
        else
        {
            var root = Path.GetPathRoot(Path.GetTempPath());
            if (!string.IsNullOrEmpty(root))
            {
                roots.Add(root);
            }
        }

        return roots.ToArray();
    }

    public bool UsingDefaults { get; }

    public IReadOnlyList<string> Roots => _roots;

    public bool IsAllowed(string? path)
    {
        if (string.IsNullOrWhiteSpace(path))
            return false;

        string canonical;
        try
        {
            canonical = Canonicalize(path);
        }
        catch (Exception ex) when (ex is ArgumentException or NotSupportedException or PathTooLongException)
        {
            return false;
        }

        return _roots.Any(root =>
            canonical.Equals(root, _comparison) ||
            canonical.StartsWith(WithSeparator(root), _comparison));
    }

    /// <summary>
    /// Devuelve la ruta canónica o lanza si está fuera de las raíces. Si se indica
    /// una extensión, la ruta debe terminar en ella (por ejemplo, ".sql").
    /// </summary>
    public string Require(string? path, string? extension = null)
    {
        if (string.IsNullOrWhiteSpace(path))
            throw new ArgumentException("La ruta es obligatoria.", nameof(path));

        var canonical = Canonicalize(path);
        if (!string.IsNullOrWhiteSpace(extension) &&
            !canonical.EndsWith(extension, _comparison))
            throw new ArgumentException($"Sólo se permiten archivos {extension}.", nameof(path));

        if (!IsAllowed(canonical))
            throw new UnauthorizedAccessException($"La ruta está fuera de las raíces permitidas: {canonical}");

        return canonical;
    }

    private static string WithSeparator(string root) =>
        root.EndsWith(Path.DirectorySeparatorChar) || root.EndsWith(Path.AltDirectorySeparatorChar)
            ? root
            : root + Path.DirectorySeparatorChar;

    private static string Canonicalize(string path)
    {
        var full = Path.GetFullPath(path);
        var root = Path.GetPathRoot(full);
        return root is not null && full.Length > root.Length
            ? full.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar)
            : full;
    }
}
