#!/usr/bin/env bash
# Backup criptografado. Precisa de pg_dump (mesma versão do servidor ou mais nova) e age.
#   BACKUP_DATABASE_URL  usuário dono
#   AGE_RECIPIENT        chave PÚBLICA (age1...). A privada fica fora deste computador.
set -euo pipefail
umask 077
: "${BACKUP_DATABASE_URL:?defina BACKUP_DATABASE_URL}" "${AGE_RECIPIENT:?defina AGE_RECIPIENT}"
dir="${BACKUP_DIR:-backups}"; dias="${RETENCAO_DIAS:-30}"
mkdir -p "$dir"
arquivo="$dir/camisa10-$(date -u +%Y%m%dT%H%M%SZ).dump.age"
trap 'rm -f "$arquivo.parcial"' EXIT
pg_dump --format=custom --no-owner --no-privileges --dbname="$BACKUP_DATABASE_URL" | age -r "$AGE_RECIPIENT" -o "$arquivo.parcial"
mv "$arquivo.parcial" "$arquivo"
# só apaga os antigos depois de o novo existir
find "$dir" -name 'camisa10-*.dump.age' -type f -mtime "+$dias" -delete
echo "Backup criado: $arquivo"
