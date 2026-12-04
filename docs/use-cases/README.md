# Casos de uso — convención

Cada funcionalidad o historia se especifica **antes** de escribir código de producción en `UC-XX-nombre-caso-uso.md`, con este trazo fino:

1. **ID y título** (UC-XX) + Issue de GitHub vinculado + rama.
2. **Actores** (usuario CLI, consumidor API, usuario GUI, sistema externo).
3. **Precondiciones**.
4. **Flujo principal** (pasos numerados).
5. **Flujos alternativos y excepciones** (incluye cancelación y errores de proveedor).
6. **Postcondiciones** (estado del journal, reporte, efectos en base).
7. **Reglas de negocio** (idempotencia, rollback, reversibilidad, seguridad/secretos).
8. **Diagrama de secuencia** en Mermaid o PlantUML, dentro del mismo archivo.

Nombre: `UC-01-gui-real.md`, `UC-02-azure-rest-client.md`, etc. El número es secuencial y no se reutiliza.

## Índice

| UC | Título | Issue | Estado |
| --- | --- | --- | --- |
| UC-01 | Conectar la GUI real: diff, editor y resultados | [#7](https://github.com/DamianGuidone/RewindDB/issues/7) | **Implementado** — ver [`UC-01-gui-real.md`](UC-01-gui-real.md) |
| UC-02 | Localizar los mensajes internos de ejecución, rollback y trial | [#3](https://github.com/DamianGuidone/RewindDB/issues/3) | **Implementado** — ver [`UC-02-i18n-mensajes-internos.md`](UC-02-i18n-mensajes-internos.md) |
| UC-03 | GUI web con Vite + React + TypeScript (SPA servida por la API) | por crear | **Aprobado** — ver [`UC-03-gui-react-spa.md`](UC-03-gui-react-spa.md) |

## Plantilla mínima

```markdown
# UC-XX — <título>

- Issue: #N · Rama: `feat/...` · Estado: Borrador / Aprobado / Implementado

## Actores
...

## Precondiciones
...

## Flujo principal
1. ...

## Flujos alternativos / excepciones
- ...

## Postcondiciones
...

## Reglas de negocio
- ...

## Diagrama de secuencia

\`\`\`mermaid
sequenceDiagram
    actor U as Usuario
    participant UI
    participant UC as Caso de uso
    participant P as Puerto
    U->>UI: acción
    UI->>UC: ejecutar
    UC->>P: operación
    P-->>UC: resultado
    UC-->>UI: reporte
\`\`\`
```
