#!/usr/bin/env bash
# Restore into a fresh, isolated PostgreSQL instance. Never takes a database URL.
set -euo pipefail
cd "$(dirname "$0")/.."
container=$(docker run -d --network none --rm --tmpfs /var/lib/postgresql/data:rw,size=384m -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16-bookworm)
trap 'docker stop "$container" >/dev/null' EXIT
pg(){ docker exec -i -u postgres "$container" "$@"; }
for attempt in {1..60}; do
  if pg pg_isready -h 127.0.0.1 -U postgres >/dev/null; then break; fi
  sleep 1
done
pg createdb original
pg psql -X -v ON_ERROR_STOP=1 original < backend/db/001.sql
pg psql -X -v ON_ERROR_STOP=1 original <<'SQL'
INSERT INTO meting.accounts(email,password_hash) VALUES ('sample@example.invalid','dummy');
INSERT INTO meting.notes(account_id,title,body) SELECT id,'sample','test content' FROM meting.accounts;
INSERT INTO meting.sessions(digest,account_id,expires_at) SELECT decode(repeat('ab',32),'hex'),id,now()+interval '1 hour' FROM meting.accounts;
SQL
pg createdb restored
docker exec -i -u postgres -e PGDATABASE=original "$container" bash -s -- /tmp/demo.dump < scripts/backup.sh
pg cat /tmp/demo.dump |
  pg pg_restore --no-owner --no-privileges --single-transaction --exit-on-error --dbname=restored
result=$(pg psql -X -At restored -c "SELECT count(*),(SELECT count(*) FROM meting.sessions) FROM meting.notes n JOIN meting.accounts a ON n.account_id=a.id WHERE n.body='test content' AND a.email='sample@example.invalid';")
test "$result" = '1|0'
echo 'Restored note and account. Zero restored sessions.'
