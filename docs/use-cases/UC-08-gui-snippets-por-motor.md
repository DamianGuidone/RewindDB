# UC-08 — Panel de snippets por motor de base de datos

- **ID:** UC-08
- **Issue:** [#27](https://github.com/DamianGuidone/RewindDB/issues/27)
- **Rama:** `feat/gui-ide-tabs`
- **Estado:** Implementado el 2026-12-07 · Catálogo 9×4 y panel lateral verificados

## 0. Evaluación arquitectónica y criterio técnico

No hay cambio de arquitectura: los snippets son contenido de presentación derivado de los metadatos ya expuestos por `/api/engines` (id, terminador y keywords). No se requiere backend nuevo ni librería de snippets; un catálogo tipado en `src/snippets/catalog.ts` mantiene el cambio acotado, testeable y reutilizable.

## Objetivo

Dar al usuario, para **cada uno de los nueve motores**, una lista inmediata de SQL útil y seguro para probar: versión/conexión, tablas, columnas y un ejemplo completo crear-insertar-consultar con su rollback.

## Actores

- Usuario que prueba SQL contra el motor seleccionado.
- Shell IDE (panel *Snippets*).
- Motores PostgreSQL, SQL Server, SQLite, MySQL, MariaDB, Oracle, DuckDB, CockroachDB y Firebird.

## Precondiciones

- UC-05/06/07 aplicados: shell por tabs, documentos con buffer y consola de pruebas.
- Catálogo de motores disponible en la SPA (`/api/engines`).
- Textos `.resx` como fuente i18n.

## Flujo principal

1. El usuario abre la vista **Snippets** desde la barra de actividad o las tabs laterales.
2. El panel muestra los snippets del motor seleccionado en *Conexión*; si no hay motor, invita a elegir uno o usar un preset `:memory:`.
3. Cada snippet muestra título localizado, SQL de vista previa y, si aplica, rollback.
4. **Insertar** agrega el SQL al documento activo conservando el buffer actual (o al Borrador si no hay archivo), sin ejecutarlo.
5. **Copiar** copia el SQL al portapapeles con feedback.
6. El usuario ejecuta el resultado con **Ejecutar prueba** del editor, revisa filas/errores y confirma o descarta.

## Flujos alternativos y excepciones

- **Sin motor seleccionado:** aviso claro y acción a *Conexión*; no se insertan snippets de otro dialecto por sorpresa.
- **Motor desconocido:** fallback vacío con aviso (nunca SQL de otro motor).
- **Buffer con cambios:** Insertar conserva el contenido y marca dirty; guardar sigue siendo explícito.
- **DDL no reversible (MySQL/MariaDB/Oracle):** el snippet de creación incluye su rollback y el panel lo indica; la prueba por defecto se descarta.

## Postcondiciones

- El usuario puede probar cualquier motor en menos de un minuto: preset/conexión → snippet → Ejecutar prueba.
- Ningún snippet ejecuta solo; todo pasa por la consola de pruebas o la confirmación de apply.

## Reglas de negocio

- Sólo se muestran snippets del motor elegido (`providerId` exacto).
- Insertar nunca sobrescribe borradores: agrega al final del buffer activo.
- Los snippets DDL incluyen rollback par (`DROP`) y usan tablas temporales o `rewind_demo` acotadas.
- Textos nuevos desde `.resx` (es-AR/en) con paridad de claves.

## Diagrama de secuencia

```mermaid
sequenceDiagram
    actor U as Usuario
    participant Shell as Shell IDE
    participant Snip as Panel Snippets
    participant Cat as catalog.ts
    participant Ed as Editor
    participant API as RewindDB.Api

    U->>Shell: abrir vista Snippets
    Shell->>Snip: mostrar snippets del motor activo
    Snip->>Cat: snippetsForEngine(providerId)
    Cat-->>Snip: version/tablas/columnas/crear+rollback
    U->>Snip: Insertar
    Snip->>Ed: append al buffer activo (scratch o documento)
    U->>Ed: Ejecutar prueba
    Ed->>API: POST /api/trials y execute
    API-->>Ed: filas/errores en la consola
```

## Diseño detallado

- `src/snippets/catalog.ts`: `Snippet { id, engine, titleKey, sql, rollback? }` y `snippetsForEngine(engineId)`.
- Cobertura: `postgresql`, `sql-server`, `sqlite`, `mysql`, `mariadb`, `oracle`, `duckdb`, `cockroachdb`, `firebird`.
- Categorías por motor: versión/conexión, tablas, columnas y crear+insertar+consultar con rollback.
- `PanelId` nuevo `snippets` con icono `snippets`, tab lateral y `Alt+9`.
- `SnippetsPanel`: lista filtrable por motor activo, vista previa `<pre>`, botones Insertar/Copiar con iconos.

## Criterios de aceptación

- [x] Los nueve motores tienen versión, tablas, columnas y un ejemplo crear+rollback (36 snippets).
- [x] Insertar conserva el buffer actual y no ejecuta nada; Copiar informa el resultado.
- [x] Sin motor seleccionado se explica cómo elegirlo o usar un preset `:memory:`.
- [x] `npm test` **30/30**, `npm run build` OK, `dotnet build` 0/0, `dotnet test` 62/62 y smoke HTTP; 277 claves `.resx`.
