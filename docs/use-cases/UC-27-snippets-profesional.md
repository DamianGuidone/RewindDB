# UC-27 — Snippets con búsqueda y propios

- **ID:** UC-27
- **Issue:** [#49](https://github.com/DamianGuidone/RewindDB/issues/49)
- **Rama:** `feat/snippets-profesional` (desde `main`; Etapa 28 del plan de completitud)
- **Estado:** Implementado el 2026-12-07 · Búsqueda y snippets propios verificados

## 0. Evaluación arquitectónica y criterio técnico

Sólo SPA: búsqueda en cliente sobre el catálogo ya cargado y snippets propios en `localStorage` (mismo patrón que workspace/preferencias; nunca salen del navegador salvo copia/inserción explícita del usuario). Sin cambios de API. Los comentarios en español dentro del SQL del catálogo pasan a un marcador neutral (`-- <table>`), porque el SQL insertado no debe depender del idioma de la GUI.

## Objetivo

1. **Buscar** en el panel de snippets por título o SQL (catálogo + propios).
2. **Crear snippets propios** por motor (título, SQL, rollback opcional), persistidos localmente.
3. **Eliminar** los propios; insertar/copiar igual que los de catálogo.

## Hallazgos

| Hoy | Problema |
| --- | --- |
| Lista fija de 4 por motor | Sin búsqueda; repetidos entre motores |
| Sin snippets del usuario | Cada consulta habitual se reescribe a mano |
| Comentarios `-- Reemplaza…` en español dentro del SQL | La inserción arrastra idioma de la GUI |

## Flujo principal

1. Con motor elegido, el panel muestra buscador + catálogo + *Mis snippets* de ese motor.
2. *Nuevo snippet* despliega el formulario (título, motor, SQL, rollback opcional); **Guardar** lo persiste y aparece en la lista.
3. **Insertar**/**Copiar** funcionan igual para propios y de catálogo; la papelera elimina sólo los propios (tras el clic, sin recargar).

## Diseño detallado

- `CustomSnippet { id, engine, title, sql, rollback? }` en `localStorage['rewinddb.customSnippets']`.
- `SnippetsPanel`: normaliza catálogo (`titleKey` → texto) y propios a una lista común filtrable por texto; formulario de alta con motor por defecto = actual; borrado con `ConnDelete`.
- Catálogo: comentarios de ejemplo a `-- <table>` / `-- <TABLE>` (neutros).

## Criterios de aceptación

- [x] Buscar por texto muestra sólo coincidencias (título o SQL), de catálogo y propios.
- [x] Crear un snippet propio lo persiste, aparece en su motor y se puede insertar, copiar y eliminar.
- [x] El catálogo ya no contiene comentarios en español (`-- <table>`/`-- <TABLE>`).
- [x] `npm test` **62/62** y builds en verde; textos nuevos desde `.resx` (367 claves).
