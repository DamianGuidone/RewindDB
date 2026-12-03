# Setup profesional del repositorio en GitHub

Guía para dejar el proyecto bien armado. Los archivos de templates ya están incluidos en `.github/`.

---

## 1. Crear el repositorio y subir el código

1. Crear repo **público** con el nombre elegido (sin README, licencia ni `.gitignore` iniciales: ya los tenemos).
2. En el directorio `v1/`:

```bash
git remote add origin https://github.com/DamianGuidone/RewindDB.git
git push -u origin main
```

> El repo local ya tiene 13 commits con historial limpio. No pushear desde el repo `RewindDB` padre: ahí está el historial con datos de cliente.

## 2. Proteger `main`

**Settings → Branches → Add branch ruleset** para `main`:

- Requerir pull request antes de mergear (1 aprobación).
- Requerir que las conversaciones estén resueltas.
- Requerir status checks: el job `test` de `.github/workflows/ci.yml`.
- Bloquear force pushes y borrado de la rama.
- Opcional: requerir commits firmados.

## 3. Labels

**Issues → Labels**. Borrar las defaults y crear:

| Label | Color | Uso |
| --- | --- | --- |
| `bug` | `d73a4a` | Fallos confirmados |
| `enhancement` | `a2eeef` | Funcionalidad nueva |
| `documentation` | `0075ca` | README y docs |
| `deuda-tecnica` | `d876e3` | Refactors pendientes |
| `testing` | `bfd4f2` | Tests y cobertura |
| `ci` | `fbca04` | GitHub Actions |
| `ui` | `5319e7` | Avalonia / temas |
| `seguridad` | `b60205` | Secretos y auditoría |
| `release` | `0e8a16` | Publicación de versiones |
| `buen-primer-issue` | `7057ff` | Tareas acotadas |

## 4. Milestones

- **v0.1.0 — Publicación**: issues 6 y 7 del borrador.
- **v0.2.0 — GUI real**: issues 4 y 5.
- **Backlog**: deuda técnica y tests de integración (issues 1 a 3).

## 5. Issues

El contenido está en `docs/ISSUES_BORRADOR.md`. Hay dos formas de crearlos:

**Desde la web**: abrir cada bloque, copiar título y cuerpo, pegar en *New issue*, asignar label y milestone.

**Con GitHub CLI** (recomendado, una vez instalado y autenticado):

```bash
gh auth login
gh label create "deuda-tecnica" --color "D876E3" --description "Refactors pendientes"
gh issue create --title "Extraer AzureDevOpsRestClient compartido" \
  --body-file issue2.md --label "deuda-tecnica" --milestone "Backlog"
gh issue edit 6 --state closed
gh issue list --state all
```

Para cambiar estados: `gh issue close 1`, `gh issue reopen 1`, `gh issue edit 1 --add-label testing`.

## 6. Projects (tablero)

**Projects → New project → Board**. Columnas: `Todo`, `In progress`, `Review`, `Done`.

Automatizaciones:
- Issue abierto o PR abierto → `Todo`.
- Issue asignado → `In progress`.
- PR aprobado → `Review`.
- PR mergeado → `Done`.

Agregar los issues del borrador arrastrándolos desde *Issues*.

## 7. Templates incluidos

- `.github/ISSUE_TEMPLATE/bug_report.yml`
- `.github/ISSUE_TEMPLATE/feature_request.yml`
- `.github/ISSUE_TEMPLATE/config.yml`
- `.github/pull_request_template.md`
- `.github/dependabot.yml`

## 8. Actions

El workflow `ci.yml` ya corre `restore → build → test`. Después del rename, verificar que siga apuntando al `.slnx` correcto y que el badge del README use el nuevo nombre:

```md
[![CI](https://github.com/DamianGuidone/RewindDB/actions/workflows/ci.yml/badge.svg)](...)
```

## 9. Seguridad

- **Settings → Security**: activar *Dependency graph*, *Dependabot alerts* y *Secret scanning*.
- Habilitar *Private vulnerability reporting*.
- Nunca pegar PAT ni tokens en issues ni PRs: las variables de entorno están documentadas en el README.

## 10. Cierre

- Completar el **About** del repo con descripción, website y topics: `dotnet`, `database`, `sql`, `cli`, `rollback`, `devtools`, `postgresql`, `mysql`, `oracle`, `sqlserver`, `sqlite`, `github-actions`.
- Crear el release **v0.1.0** con *Generate release notes*.
- Agregar una imagen social (1200×630) con datos sintéticos.
