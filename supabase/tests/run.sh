#!/usr/bin/env bash
# Run a SQL test file against a throwaway postgres:17 with the current schema snapshot.
# Usage: bash supabase/tests/run.sh <test.sql> [migration.sql ...]
# Loads: stubs.sql, supabase/schema.sql, default Supabase-like grants, seed, the L'Oréal products migration,
# the given migrations, then the test. Needs only committed files.
# Exits non-zero if the output contains FAIL or ERROR.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TEST="$1"; shift
WORK="$(mktemp -d)"
trap 'docker rm -f "$NAME" >/dev/null 2>&1 || true; rm -rf "$WORK"' EXIT
NAME="bs-sqltest-$$"

cp "$ROOT/supabase/tests/stubs.sql" "$WORK/00_stubs.sql"
cp "$ROOT/supabase/schema.sql" "$WORK/01_schema.sql"
cat > "$WORK/02_grants.sql" <<'SQL'
grant usage on schema public to anon, authenticated;
grant all on all tables in schema public to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
SQL
cp "$ROOT/supabase/tests/seed.sql" "$WORK/03_seed.sql"
# Receipt products: stub rows for the existing products the L'Oréal migration updates by id,
# then the committed migration itself (adds EANs, inserts the rest).
LOREAL="$ROOT/supabase/migrations/20261218100000_loreal_receipt_products.sql"
python3 -I - "$LOREAL" >> "$WORK/03_seed.sql" <<'PY'
import re, sys
ids = re.findall(r"^\s*\('([0-9a-f-]{36})', '\d{8,14}'", open(sys.argv[1], encoding="utf-8").read(), re.M)
print("insert into public.products (id, shop_id, name, price, quantity, status) values")
print(",\n".join(f"('{i}', '13638580-6cdb-47a4-9f81-60709c7884f5', 'Existing product {n}', 10, 0, 'sold_out')"
                  for n, i in enumerate(ids, 1)) + ";")
PY
cp "$LOREAL" "$WORK/04_loreal.sql"
i=10
for m in "$@"; do cp "$m" "$WORK/${i}_$(basename "$m")"; i=$((i+1)); done
cp "$TEST" "$WORK/99_test.sql"

docker run -d --name "$NAME" -e POSTGRES_HOST_AUTH_METHOD=trust -v "$WORK:/t:ro" postgres:17 >/dev/null
for _ in $(seq 1 60); do
  [[ "$(docker logs "$NAME" 2>&1 | grep -c 'ready to accept connections')" -ge 2 ]] && break
  sleep 1
done

P=(docker exec "$NAME" psql -U postgres -v ON_ERROR_STOP=1 -q)
"${P[@]}" -f /t/00_stubs.sql >/dev/null
"${P[@]}" -f /t/01_schema.sql >/dev/null
"${P[@]}" -f /t/02_grants.sql >/dev/null
"${P[@]}" -f /t/03_seed.sql >/dev/null
"${P[@]}" -f /t/04_loreal.sql >/dev/null
for f in "$WORK"/1[0-9]_*.sql; do
  [[ -e "$f" ]] || continue
  echo "== migration $(basename "$f")"
  "${P[@]}" -f "/t/$(basename "$f")"
done
OUT="$(docker exec "$NAME" psql -U postgres -q -At -f /t/99_test.sql 2>&1 || true)"
echo "$OUT"
if grep -qE 'FAIL|ERROR' <<<"$OUT"; then exit 1; fi
