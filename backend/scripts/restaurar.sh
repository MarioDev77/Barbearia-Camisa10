#!/usr/bin/env bash
# Restaura em um banco VAZIO. Nunca apaga nada.
#   uso: AGE_IDENTITY=chave.txt RESTORE_DATABASE_URL=... scripts/restaurar.sh arquivo.dump.age
set -euo pipefail
: "${RESTORE_DATABASE_URL:?defina RESTORE_DATABASE_URL}" "${AGE_IDENTITY:?defina AGE_IDENTITY}"
arquivo="${1:?informe o arquivo de backup}"
tabelas=$(psql --dbname="$RESTORE_DATABASE_URL" -Atc "select count(*) from pg_tables where schemaname='public'")
[ "$tabelas" = "0" ] || { echo "O banco de destino não está vazio. Nada foi alterado." >&2; exit 1; }
age -d -i "$AGE_IDENTITY" "$arquivo" | pg_restore --no-owner --no-privileges --single-transaction --exit-on-error --dbname="$RESTORE_DATABASE_URL"
echo "Restaurado. Rode as migrações (npm run db:migrate) para recriar o usuário da aplicação."
