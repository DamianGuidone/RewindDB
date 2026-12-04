# UC-02 — Localizar los mensajes internos de ejecución, rollback y trial

- Issue: [#3](https://github.com/DamianGuidone/RewindDB/issues/3) · Rama: `fix/i18n-mensajes-internos` · Estado: Implementado

## Objetivo

Eliminar los literales de UI del proyecto `RewindDB.Application`. Los mensajes
que ve el usuario a través de `IProgressReporter` o de una excepción deben
resolverse siempre con `ITextLocalizer`, de modo que `--culture en` (CLI) y el
selector de idioma de Avalonia (GUI) cubran también el flujo interno, no sólo
los menús y encabezados.

> Nota histórica: `ExecutePlan` y `RollbackRunner` ya fueron localizados en el
> commit `5e20187` con las claves `Exec_*` / `Rollback_*`. Este caso de uso
> cierra el Issue #3: verifica ese trabajo y localiza los literales que quedaron
> en `TrialService` y `TrialRegistry`.

## Actores

- Usuario CLI (`rewind apply`, `rewind rollback`, `rewind trial`).
- Consumidor API (reporter de `RewindDB.Api`).
- Usuario GUI (Avalonia, cambio de idioma en caliente).
- Sistema de tests (localizador determinista por cultura).

## Precondiciones

- Existe el puerto `ITextLocalizer` en `Domain` y su implementación por recursos
  en `Infrastructure` (`Messages.resx` / `Messages.en.resx`).
- Los hosts inyectan el localizador: CLI `Program.Loc`, API (DI), GUI
  `UiTextLocalizer` vía `UiDependencies`.
- Las claves nuevas se agregan en ambos `.resx` y se verifica paridad.

## Flujo principal

1. El host crea un `ITextLocalizer` con la cultura elegida (`--culture en`,
   variable `REWINDDB_CULTURE` o selector de la GUI).
2. El host inyecta el localizador en `ExecutePlan`, `RollbackRunner`,
   `TrialService` y `TrialRegistry` (los tres últimos con valor por defecto
   `PassthroughTextLocalizer` cuando no se inyecta nada).
3. `ExecutePlan` publica `Exec_Skipped`, `Exec_Running` y `Exec_Error` a través del
   reporter; `RollbackRunner` publica `Rollback_Running` y `Rollback_Error`.
4. `TrialService` publica `Trial_Result`, `Trial_Confirmed` y `Trial_Discarded`
   con el token `Trial_Ok` cuando una sentencia no produjo error.
5. `TrialService.EnsureOpen` lanza `InvalidOperationException` con
   `Trial_AlreadyClosed`.
6. `TrialRegistry.Get` lanza `KeyNotFoundException` con `Trial_NotFound`.
7. `ResourceTextLocalizer.Get` resuelve la plantilla para la cultura activa y
   formatea los argumentos con `CultureInfo.InvariantCulture`.

## Flujos alternativos y excepciones

- **Sin localizador inyectado:** se usa `PassthroughTextLocalizer`; el mensaje
  es la clave con los argumentos formateados. Ningún host de producción está en
  este caso.
- **Clave ausente en los recursos:** `ResourceTextLocalizer` devuelve la clave,
  nunca una excepción (comportamiento existente, cubierto por tests).
- **Cultura no soportada:** `ResourceManager` hace fallback a `Messages.resx`
  (es-AR).
- **Cancelación:** `OperationCanceledException` se propaga antes de publicar
  mensajes nuevos; no se altera el journal.

## Postcondiciones

- No quedan literales de UI en `src/RewindDB.Application/**/*.cs`: todo texto
  orientado al usuario pasa por `_text.Get(...)`.
- Los `.resx` mantienen la misma cantidad de claves (paridad verificada con
  `.opencode/tools/check_resx_parity.py`).
- `dotnet build RewindDB.slnx` → 0 errores / 0 advertencias; `dotnet test` →
  todos los tests en verde, incluidos los de localización.
- Los mensajes de apply/rollback/trial cambian con `--culture en`.

## Reglas de negocio

- Un mensaje nunca incluye secretos ni datos de conexión; sólo nombre de script
  y mensaje de error del motor.
- La IA sigue siendo sugerencia revisable: este caso de uso no ejecuta nada
  automáticamente.
- El journal y las decisiones de idempotencia/rollback no se modifican.
- Convención de claves: prefijo por caso de uso (`Exec_`, `Rollback_`,
  `Trial_`, `Ui_`).

## Diagrama de secuencia

```mermaid
sequenceDiagram
    actor U as Usuario CLI/GUI
    participant H as Host (CLI/API/App)
    participant L as ITextLocalizer
    participant UC as ExecutePlan / RollbackRunner / TrialService
    participant R as IProgressReporter

    U->>H: apply / rollback / trial (--culture en)
    H->>L: new ResourceTextLocalizer("en")
    H->>UC: inyectar localizador
    UC->>L: Get("Exec_Running"/"Rollback_Error"/"Trial_NotFound", args)
    L-->>UC: plantilla localizada formateada
    UC->>R: Report / ReportMessage / excepción
    R-->>U: mensaje en inglés
```

## Criterios de aceptación (Issue #3)

- [x] `ITextLocalizer` inyectable con `PassthroughTextLocalizer` por defecto en
      `ExecutePlan`, `RollbackRunner`, `TrialService` y `TrialRegistry`.
- [x] Claves `Exec_*`, `Rollback_*` y `Trial_*` en ambos `.resx` con paridad.
- [x] `rewind apply --culture en` y `rewind rollback --culture en` producen
      mensajes en inglés (verificable vía tests con `FakeProvider`).
- [x] No quedan literales de UI en `Application`; los tests de localización
      siguen pasando.
