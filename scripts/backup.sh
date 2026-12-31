#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${PGDATABASE:?Chọn cơ sở dữ liệu MetingTask bằng PGDATABASE}"
dest=${1:?Chọn đường dẫn tệp mới trong thư mục riêng}
tmp=$(mktemp "${dest}.XXXXXX")
trap 'rm -f -- "$tmp"' EXIT
pg_dump --no-password --format=custom --schema=meting --exclude-table-data=meting.sessions --exclude-table-data=meting.account_tokens --file="$tmp"
pg_restore --list "$tmp" >/dev/null
ln -T -- "$tmp" "$dest"
