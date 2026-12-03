# Puertas de calidad

El workflow `.github/workflows/ci.yml` corre en `push` y `pull_request` a `main`. Si una puerta falla, el check de GitHub queda en rojo y la rama protegida no se puede mergear.

| # | Puerta | Comando | Criterio |
| --- | --- | --- | --- |
| 1 | Secretos | `bash scripts/audit-secrets.sh` | Sin tokens (`ghp_`, `github_pat_`, `glpat-`, `AKIA`, claves privadas) ni `.env`, `.db`, `.sqlite`, `connections.json` trackeados |
| 2 | Build | `dotnet build RewindDB.slnx -c Release -warnaserror` | 0 errores y 0 advertencias |
| 3 | Funcionales | `dotnet test --filter "Category!=Performance"` | 36 tests verdes, sin credenciales ni red real |
| 4 | Rendimiento | `dotnet test --filter "Category=Performance"` | 4 presupuestos verdes |

## Presupuestos confirmados

| Escenario | Límite |
| --- | --- |
| Cargar 5.000 scripts desde carpeta con árbol de grupos | < 2 s |
| Calcular plan (dry run) | < 500 ms |
| Aplicar 1.000 scripts con commit por script (SQLite) | < 60 s |
| Cancelación respondida | < 100 ms |

Los tiempos se miden con `Stopwatch` **dentro** del test; la creación de archivos del setup no cuenta. Cada test usa `Assert.True(elapsed < limite, mensaje)`, así que un presupuesto roto falla el CI.

## Ejecución local

```bash
bash scripts/audit-secrets.sh
dotnet build RewindDB.slnx -c Release -warnaserror
dotnet test RewindDB.slnx -c Release --filter "Category!=Performance"
dotnet test RewindDB.slnx -c Release --filter "Category=Performance"
dotnet test RewindDB.slnx -c Release   # todo junto
```

## Tests de integración (fuera de CI)

`docs/ISSUES_BORRADOR.md` issue 3 propone tests con `Trait Category=Integration`, habilitados sólo por variables de entorno. Mientras no existan, la CI **no** usa credenciales: los proveedores remotos se prueban con `HttpMessageHandler` y gateways falsos.
