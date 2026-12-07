# UC-16 — Auditoría de secretos, licencias y publicación `v0.1.0`

- **ID:** UC-16
- **Issue:** [#1](https://github.com/DamianGuidone/RewindDB/issues/1)
- **Rama:** `feat/publicacion-v010` (desde `main`; cola T3)
- **Estado:** Implementado el 2026-12-07 · Auditoría OK, paquete verificado desde instalación limpia
- **Gate:** el usuario confirmó avanzar con T3 el 2026-12-07. El repo vuelve a **público** recién después de verificar el paquete, antes del tag/release.

## 0. Evaluación arquitectónica y criterio técnico

Sin cambios de producto: auditoría, metadatos de empaquetado y publicación. Decisiones:

- **Release en GitHub con el `.nupkg` adjunto** (descargable e instalable con `--add-source`), no push a nuget.org: eso requiere la API key de la cuenta del usuario y queda como paso manual documentado. La aceptación del issue se cumple con la instalación desde el artefacto verificado en carpeta limpia.
- **Oracle**: se publica con aviso explícito (términos de distribución gratuita de Oracle, no OSI) en `THIRD_PARTY_LICENSES.md` y README; separar el proveedor en otro paquete es refactor mayor fuera de alcance.
- Capturas/GIF del README: paso manual del usuario (con datos sintéticos); esta UC deja los textos listos y los huecos marcados si faltan.

## Auditoría previa

| Ítem del Issue #1 | Estado |
| --- | --- |
| Auditoría de secretos en CI | ✔ Puerta 1 (`scripts/audit-secrets.sh`) en verde |
| README quickstart | Parcial: existe; corregir conteo de tests e instalación post-release |
| `dotnet pack` del tool | `PackAsTool` ✔ (`rewind`, `DamianGuidone.RewindDB` v0.1.0); faltan `PackageReadmeFile`/`RepositoryUrl` y verificar install limpia |
| Licencias de dependencias | Tabla desactualizada (Avalonia removido, versiones viejas): actualizar contra los `PackageReference` reales |

## Flujo

1. Correr `scripts/audit-secrets.sh` (debe dar OK).
2. Actualizar `docs/THIRD_PARTY_LICENSES.md` desde los `PackageReference` directos reales.
3. Ajustar README (instalación desde Release + desde código; conteo de tests) y metadatos del paquete (`PackageReadmeFile`, `RepositoryUrl`).
4. `dotnet pack -c Release` a un feed local temporal → `dotnet tool install --tool-path <tmp> --add-source <feed> DamianGuidone.RewindDB` → desde una carpeta limpia, `<tmp>/rewind providers` OK.
5. Merge a `main` (PR con CI verde) → repo a **público** → tag `v0.1.0` → GitHub Release con notas (desde `CHANGELOG`/`RELEASE_NOTES`) y el `.nupkg` adjunto → cerrar Issue #1.

## Criterios de aceptación

- [x] Auditoría de secretos OK (`scripts/audit-secrets.sh` exit 0) y CI verde en el PR.
- [x] Licencias al día contra los paquetes reales (Avalonia removido, versiones corregidas); aviso Oracle explícito.
- [x] `rewind providers` funciona desde una instalación limpia del `.nupkg` (`dotnet tool install --tool-path <tmp> --add-source <feed>`, ejecutado desde carpeta limpia).
- [x] Release `v0.1.0` publicada con notas y artefacto; Issue #1 cerrado.
- [x] Paso manual documentado: push a nuget.org con la API key del usuario (cuando decida) y capturas/GIF del README.
