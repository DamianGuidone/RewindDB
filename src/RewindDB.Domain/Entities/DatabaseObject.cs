namespace RewindDB.Domain.Entities;

/// <summary>Objeto (PROCEDURE/FUNCTION/TRIGGER/VIEW) detectado en un script (UC-30).</summary>
public sealed record ParsedScriptObject(string ObjectType, string? Schema, string Name)
{
    /// <summary>Nombre tal como se muestra en la GUI: schema.name o sólo name.</summary>
    public string QualifiedName => string.IsNullOrEmpty(Schema) ? Name : $"{Schema}.{Name}";
}

/// <summary>
/// Resultado de comparar un script contra la BD (UC-30). El rollback sugerido
/// es una propuesta determinista desde la definición vigente: nunca se guarda
/// ni se ejecuta sin revisión y confirmación del usuario.
/// </summary>
public sealed record DatabaseObjectDefinition(
    bool Supported,
    bool Exists,
    string? ObjectType,
    string? ObjectName,
    string? DefinitionSql,
    string? SuggestedRollbackSql,
    string Detail);
