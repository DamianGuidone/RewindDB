namespace RewindDB.Domain.Entities;

/// <summary>
/// Result set de una consulta con nombres de columna (UC-31): habilita la
/// grilla estilo SSMS en la GUI, donde antes sólo viajaban los valores.
/// </summary>
public sealed record DbQueryResult(
    IReadOnlyList<string> Columns,
    IReadOnlyList<object?[]> Rows);
