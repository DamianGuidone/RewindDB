/** Catálogo de snippets por motor. Sólo presentación: nunca se ejecuta solo. */

export interface Snippet {
  id: string;
  engine: string;
  titleKey: string;
  sql: string;
  rollback?: string;
}

const CATALOG: Record<string, Snippet[]> = {
  postgresql: [
    {
      id: 'pg-version',
      engine: 'postgresql',
      titleKey: 'SnipVersion',
      sql: "SELECT version() AS version, current_database() AS database, current_schema() AS schema;",
    },
    {
      id: 'pg-tables',
      engine: 'postgresql',
      titleKey: 'SnipTables',
      sql: "SELECT table_schema, table_name\nFROM information_schema.tables\nWHERE table_schema NOT IN ('pg_catalog', 'information_schema')\nORDER BY 1, 2;",
    },
    {
      id: 'pg-columns',
      engine: 'postgresql',
      titleKey: 'SnipColumns',
      sql: "-- Reemplaza rewind_demo por tu tabla.\nSELECT table_name, column_name, data_type, is_nullable\nFROM information_schema.columns\nWHERE table_schema = current_schema()\n  AND table_name = 'rewind_demo'\nORDER BY ordinal_position;",
    },
    {
      id: 'pg-create',
      engine: 'postgresql',
      titleKey: 'SnipCreateRollback',
      sql: "CREATE TEMP TABLE rewind_demo (id integer PRIMARY KEY, name text NOT NULL);\nINSERT INTO rewind_demo VALUES (1, 'uno'), (2, 'dos');\nSELECT * FROM rewind_demo ORDER BY id;",
      rollback: 'DROP TABLE IF EXISTS rewind_demo;',
    },
  ],
  'sql-server': [
    {
      id: 'ss-version',
      engine: 'sql-server',
      titleKey: 'SnipVersion',
      sql: 'SELECT @@VERSION AS version, DB_NAME() AS database_name, SCHEMA_NAME() AS schema_name;',
    },
    {
      id: 'ss-tables',
      engine: 'sql-server',
      titleKey: 'SnipTables',
      sql: 'SELECT s.name AS schema_name, t.name AS table_name\nFROM sys.tables AS t\nJOIN sys.schemas AS s ON t.schema_id = s.schema_id\nORDER BY 1, 2;',
    },
    {
      id: 'ss-columns',
      engine: 'sql-server',
      titleKey: 'SnipColumns',
      sql: "-- Reemplaza rewind_demo por tu tabla.\nSELECT t.name AS table_name, c.name AS column_name, ty.name AS data_type\nFROM sys.columns AS c\nJOIN sys.tables AS t ON c.object_id = t.object_id\nJOIN sys.types AS ty ON c.user_type_id = ty.user_type_id\nWHERE t.name = 'rewind_demo'\nORDER BY c.column_id;",
    },
    {
      id: 'ss-create',
      engine: 'sql-server',
      titleKey: 'SnipCreateRollback',
      sql: "CREATE TABLE #rewind_demo (id int PRIMARY KEY, name nvarchar(80) NOT NULL);\nINSERT INTO #rewind_demo VALUES (1, N'uno'), (2, N'dos');\nSELECT * FROM #rewind_demo ORDER BY id;",
      rollback: 'DROP TABLE IF EXISTS #rewind_demo;',
    },
  ],
  sqlite: [
    {
      id: 'lite-version',
      engine: 'sqlite',
      titleKey: 'SnipVersion',
      sql: 'SELECT sqlite_version() AS version;',
    },
    {
      id: 'lite-tables',
      engine: 'sqlite',
      titleKey: 'SnipTables',
      sql: "SELECT name, type FROM sqlite_master\nWHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%'\nORDER BY name;",
    },
    {
      id: 'lite-columns',
      engine: 'sqlite',
      titleKey: 'SnipColumns',
      sql: '-- Reemplaza rewind_demo por tu tabla.\nPRAGMA table_info(rewind_demo);',
    },
    {
      id: 'lite-create',
      engine: 'sqlite',
      titleKey: 'SnipCreateRollback',
      sql: "CREATE TEMP TABLE rewind_demo (id INTEGER PRIMARY KEY, name TEXT NOT NULL);\nINSERT INTO rewind_demo VALUES (1, 'uno'), (2, 'dos');\nSELECT * FROM rewind_demo ORDER BY id;",
      rollback: 'DROP TABLE IF EXISTS rewind_demo;',
    },
  ],
  mysql: [
    {
      id: 'my-version',
      engine: 'mysql',
      titleKey: 'SnipVersion',
      sql: 'SELECT VERSION() AS version, DATABASE() AS database_name;',
    },
    {
      id: 'my-tables',
      engine: 'mysql',
      titleKey: 'SnipTables',
      sql: 'SELECT table_name, table_type FROM information_schema.tables\nWHERE table_schema = DATABASE()\nORDER BY table_name;',
    },
    {
      id: 'my-columns',
      engine: 'mysql',
      titleKey: 'SnipColumns',
      sql: "-- Reemplaza rewind_demo por tu tabla.\nSELECT table_name, column_name, column_type, is_nullable\nFROM information_schema.columns\nWHERE table_schema = DATABASE() AND table_name = 'rewind_demo'\nORDER BY ordinal_position;",
    },
    {
      id: 'my-create',
      engine: 'mysql',
      titleKey: 'SnipCreateRollback',
      sql: "CREATE TEMPORARY TABLE rewind_demo (id INT PRIMARY KEY, name VARCHAR(80) NOT NULL);\nINSERT INTO rewind_demo VALUES (1, 'uno'), (2, 'dos');\nSELECT * FROM rewind_demo ORDER BY id;",
      rollback: 'DROP TEMPORARY TABLE IF EXISTS rewind_demo;',
    },
  ],
  mariadb: [
    {
      id: 'maria-version',
      engine: 'mariadb',
      titleKey: 'SnipVersion',
      sql: 'SELECT VERSION() AS version, DATABASE() AS database_name;',
    },
    {
      id: 'maria-tables',
      engine: 'mariadb',
      titleKey: 'SnipTables',
      sql: 'SELECT table_name, table_type FROM information_schema.tables\nWHERE table_schema = DATABASE()\nORDER BY table_name;',
    },
    {
      id: 'maria-columns',
      engine: 'mariadb',
      titleKey: 'SnipColumns',
      sql: "-- Reemplaza rewind_demo por tu tabla.\nSELECT table_name, column_name, column_type, is_nullable\nFROM information_schema.columns\nWHERE table_schema = DATABASE() AND table_name = 'rewind_demo'\nORDER BY ordinal_position;",
    },
    {
      id: 'maria-create',
      engine: 'mariadb',
      titleKey: 'SnipCreateRollback',
      sql: "CREATE TEMPORARY TABLE rewind_demo (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(80) NOT NULL);\nINSERT INTO rewind_demo (name) VALUES ('uno'), ('dos');\nSELECT * FROM rewind_demo ORDER BY id;",
      rollback: 'DROP TEMPORARY TABLE IF EXISTS rewind_demo;',
    },
  ],
  oracle: [
    {
      id: 'ora-version',
      engine: 'oracle',
      titleKey: 'SnipVersion',
      sql: "SELECT banner AS version FROM v$version WHERE ROWNUM = 1;",
    },
    {
      id: 'ora-tables',
      engine: 'oracle',
      titleKey: 'SnipTables',
      sql: 'SELECT table_name FROM user_tables ORDER BY table_name;',
    },
    {
      id: 'ora-columns',
      engine: 'oracle',
      titleKey: 'SnipColumns',
      sql: "-- Reemplaza REWIND_DEMO por tu tabla.\nSELECT table_name, column_name, data_type, nullable\nFROM user_tab_columns\nWHERE table_name = 'REWIND_DEMO'\nORDER BY column_id;",
    },
    {
      id: 'ora-create',
      engine: 'oracle',
      titleKey: 'SnipCreateRollback',
      sql: "CREATE TABLE rewind_demo (id NUMBER PRIMARY KEY, name VARCHAR2(80) NOT NULL);\nINSERT INTO rewind_demo VALUES (1, 'uno');\nINSERT INTO rewind_demo VALUES (2, 'dos');\nSELECT * FROM rewind_demo ORDER BY id;",
      rollback: 'DROP TABLE rewind_demo;',
    },
  ],
  duckdb: [
    {
      id: 'duck-version',
      engine: 'duckdb',
      titleKey: 'SnipVersion',
      sql: 'SELECT version() AS version, current_database() AS database_name;',
    },
    {
      id: 'duck-tables',
      engine: 'duckdb',
      titleKey: 'SnipTables',
      sql: "SELECT table_schema, table_name FROM information_schema.tables\nWHERE table_schema NOT IN ('pg_catalog', 'information_schema')\nORDER BY 1, 2;",
    },
    {
      id: 'duck-columns',
      engine: 'duckdb',
      titleKey: 'SnipColumns',
      sql: "-- Reemplaza rewind_demo por tu tabla.\nSELECT table_name, column_name, data_type, is_nullable\nFROM information_schema.columns\nWHERE table_name = 'rewind_demo'\nORDER BY ordinal_position;",
    },
    {
      id: 'duck-create',
      engine: 'duckdb',
      titleKey: 'SnipCreateRollback',
      sql: "CREATE TEMP TABLE rewind_demo (id INTEGER PRIMARY KEY, name VARCHAR NOT NULL);\nINSERT INTO rewind_demo VALUES (1, 'uno'), (2, 'dos');\nSELECT * FROM rewind_demo ORDER BY id;",
      rollback: 'DROP TABLE IF EXISTS rewind_demo;',
    },
  ],
  cockroachdb: [
    {
      id: 'roach-version',
      engine: 'cockroachdb',
      titleKey: 'SnipVersion',
      sql: 'SELECT version() AS version, current_database() AS database_name;',
    },
    {
      id: 'roach-tables',
      engine: 'cockroachdb',
      titleKey: 'SnipTables',
      sql: "SELECT table_schema, table_name FROM information_schema.tables\nWHERE table_schema = 'public'\nORDER BY table_name;",
    },
    {
      id: 'roach-columns',
      engine: 'cockroachdb',
      titleKey: 'SnipColumns',
      sql: "-- Reemplaza rewind_demo por tu tabla.\nSELECT table_name, column_name, data_type, is_nullable\nFROM information_schema.columns\nWHERE table_schema = 'public' AND table_name = 'rewind_demo'\nORDER BY ordinal_position;",
    },
    {
      id: 'roach-create',
      engine: 'cockroachdb',
      titleKey: 'SnipCreateRollback',
      sql: "CREATE TABLE rewind_demo (id INT PRIMARY KEY, name STRING NOT NULL);\nINSERT INTO rewind_demo VALUES (1, 'uno'), (2, 'dos');\nSELECT * FROM rewind_demo ORDER BY id;",
      rollback: 'DROP TABLE IF EXISTS rewind_demo;',
    },
  ],
  firebird: [
    {
      id: 'fb-version',
      engine: 'firebird',
      titleKey: 'SnipVersion',
      sql: 'SELECT RDB$ENGINE_VERSION AS version FROM RDB$DATABASE;',
    },
    {
      id: 'fb-tables',
      engine: 'firebird',
      titleKey: 'SnipTables',
      sql: "SELECT TRIM(RDB$RELATION_NAME) AS table_name\nFROM RDB$RELATIONS\nWHERE RDB$SYSTEM_FLAG = 0\nORDER BY 1;",
    },
    {
      id: 'fb-columns',
      engine: 'firebird',
      titleKey: 'SnipColumns',
      sql: "-- Reemplaza REWIND_DEMO por tu tabla.\nSELECT TRIM(r.RDB$RELATION_NAME) AS table_name, TRIM(rf.RDB$FIELD_NAME) AS column_name\nFROM RDB$RELATION_FIELDS rf\nJOIN RDB$RELATIONS r ON rf.RDB$RELATION_ID = r.RDB$RELATION_ID\nWHERE TRIM(r.RDB$RELATION_NAME) = 'REWIND_DEMO'\nORDER BY rf.RDB$FIELD_POSITION;",
    },
    {
      id: 'fb-create',
      engine: 'firebird',
      titleKey: 'SnipCreateRollback',
      sql: "CREATE TABLE REWIND_DEMO (ID INTEGER PRIMARY KEY, NAME VARCHAR(80) NOT NULL);\nINSERT INTO REWIND_DEMO VALUES (1, 'uno');\nINSERT INTO REWIND_DEMO VALUES (2, 'dos');\nSELECT * FROM REWIND_DEMO ORDER BY ID;",
      rollback: 'DROP TABLE REWIND_DEMO;',
    },
  ],
};

export const snippetEngines = Object.keys(CATALOG);

export function snippetsForEngine(engineId: string | undefined): Snippet[] {
  return engineId ? CATALOG[engineId.toLowerCase()] ?? [] : [];
}
