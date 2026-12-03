#!/usr/bin/env bash
# Entornos de base de datos locales para probar RewindDB.
set -euo pipefail

usage() {
  cat <<'EOF'
Uso: bash scripts/dev-env.sh <comando> [motor]

Comandos:
  up [motor]      Levanta todos los motores o uno solo
  down            Baja los contenedores (sin borrar volúmenes)
  reset           Baja y borra los volúmenes (datos de prueba)
  status          Muestra el estado y healthchecks
  logs [motor]    Sigue los logs de todos o de un motor

Motores: postgres, sqlserver, mysql, mariadb, oracle, cockroach, firebird
SQLite y DuckDB son en proceso: no necesitan contenedor.
EOF
}

cmd="${1:-}"
engine="${2:-}"

case "$cmd" in
  up)
    if [ -n "$engine" ]; then
      docker compose --profile full up -d "$engine"
    else
      docker compose --profile full up -d
    fi
    ;;
  down)
    docker compose --profile full down
    ;;
  reset)
    docker compose --profile full down -v
    ;;
  status)
    docker compose --profile full ps
    ;;
  logs)
    if [ -n "$engine" ]; then
      docker compose --profile full logs -f "$engine"
    else
      docker compose --profile full logs -f
    fi
    ;;
  *)
    usage
    exit 1
    ;;
esac
