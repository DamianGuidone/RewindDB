# UC-34 — Publicación v0.2.0, GitHub Pages con capturas y repo protegido

- **ID:** UC-34
- **Issue:** [#74](https://github.com/DamianGuidone/RewindDB/issues/74)
- **Rama:** `feat/pages-publicacion` (desde `main`; Etapa 35)
- **Estado:** Implementado el 2026-12-08 · Pages publicado, `main` protegida y release v0.2.0

## Objetivo

Dejar el proyecto listo para compartir públicamente con todo el trabajo de UC-30 a UC-33 adentro:

1. **GitHub Pages presentable:** el workflow ya existía pero Pages no estaba habilitado y el sitio quedó en v0.1.0 (menciona la GUI Avalonia retirada y conteos viejos). Se habilita Pages, se suma galería con las capturas reales de la GUI y se actualizan versión/conteos/arquitectura (SPA en vez de Avalonia).
2. **Repo visible pero intocable sin permiso:** el repo ya es público (código visible, MIT). Se protege `main`: PR obligatorio, check `quality-gates` en verde, sin push directo ni force-push —también para admins—, de modo que ningún colaborador (ni un fork) puede alterar el repo sin un PR mergeado por el owner. Los forks no modifican el origen por diseño de GitHub.
3. **Release v0.2.0:** bump de versión del paquete y GitHub Release con el `.nupkg` (instalable vía `--add-source`). El push a nuget.org sigue manual: requiere la API key del usuario.

## Alcance

- `docs-site/`: hero con captura principal, sección **Interfaz** con galería (5 capturas en `docs-site/img/`), badges y textos a v0.2.0/91 tests, capa `RewindDB.Web` en vez de Avalonia, estado actualizado.
- `README.md`: sección de capturas y bullets de rollback desde BD, grilla/depuración/planes y manual guiado; conteo de tests actualizado.
- Protección de rama vía API (se aplica antes de mergear esta misma PR, que debe pasar por el check `quality-gates`).
- Pages habilitado vía API (`build_type=workflow`) + homepage del repo al sitio; el merge a `main` dispara el deploy.
- Release: `dotnet pack -c Release` del CLI (0.2.0) y `gh release create v0.2.0` con el `.nupkg` adjunto y notas de UC-30..34.

## Criterios de aceptación

- [x] El sitio publicado muestra capturas reales y contenido v0.2.0 vigente; el README también.
- [x] `main` protegida por API: PR obligatorio, check `quality-gates`, sin push directo ni force-push, `enforce_admins=true` (verificado por GET).
- [x] Release v0.2.0 publicado con el `.nupkg` adjunto e instalable vía `--add-source`.
- [x] CI del PR en verde; nuget.org queda como paso manual del usuario (API key).
