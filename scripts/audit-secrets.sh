#!/usr/bin/env bash
# Auditoría de secretos y archivos prohibidos sobre archivos trackeados.
set -euo pipefail

echo "== Auditando secretos =="

pattern='(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|glpat-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----)'

if git grep -n -I -E "$pattern" -- .; then
  echo "ERROR: posible secreto encontrado en el diff trackeado."
  exit 1
fi

forbidden=$(git ls-files | grep -E '(^|/)(\.env|\.env\.[^.]+|[^/]*\.db|[^/]*\.sqlite|[^/]*\.sqlite3|connections\.json)$' || true)
if [ -n "$forbidden" ]; then
  echo "ERROR: archivos prohibidos trackeados:"
  echo "$forbidden"
  exit 1
fi

echo "OK: sin secretos ni bases de datos en el repositorio."
