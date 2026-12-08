namespace RewindDB.Domain.Entities;

/// <summary>Una fila del journal del servidor (UC-25): script aplicado y cuándo, en texto del motor.</summary>
public sealed record JournalEntry(string ScriptKey, string AppliedAt);
