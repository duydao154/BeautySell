#!/usr/bin/env bash
# Upload product pictures named <EAN>_<anything>.jpg and point each product's image_url at them.
#
# Usage (from the repo root, with .envrc loaded):
#   direnv exec . bash scripts/receipts/upload_product_images.sh ~/Loreal_FF_Receipts/product_images
#
# - Only EANs that exist in shop H-shop are uploaded; other files are listed and skipped.
# - Files go to bucket e-commerce at <shop_id>/ean-<EAN>.jpg (re-running overwrites them).
# - The storage key is read from Vault (send_mail_service_key) and never printed.
# - Old pictures are not deleted from storage.
set -euo pipefail

DIR="${1:?usage: upload_product_images.sh <image_dir>}"
: "${SUPABASE_POOLER_URL:?load .envrc first}" "${VITE_SUPABASE_URL:?load .envrc first}"

q() { docker run --rm --network host postgres:17 psql "$SUPABASE_POOLER_URL" -v ON_ERROR_STOP=1 -At -c "$1"; }

SHOP=$(q "select id from public.shops where slug = 'H-shop'")
KEY=$(q "select decrypted_secret from vault.decrypted_secrets where name = 'send_mail_service_key'")
[[ "$KEY" == sb_secret_* ]] || { echo "Vault secret send_mail_service_key is not an sb_secret_ key" >&2; exit 1; }

mapfile -t EANS < <(q "select p.ean from public.products p where p.shop_id = '$SHOP' and p.ean is not null order by p.ean")
declare -A KNOWN=()
for e in "${EANS[@]}"; do KNOWN[$e]=1; done

VALUES=()
ok=0; failed=0
for f in "$DIR"/*.jpg; do
  name=$(basename "$f")
  ean=${name%%_*}
  if [[ -z "${KNOWN[$ean]:-}" ]]; then
    echo "skip   $name (no product with this EAN)"
    continue
  fi
  path="$SHOP/ean-$ean.jpg"
  code=$(curl -s -o /dev/null -w '%{http_code}' -X POST \
    "$VITE_SUPABASE_URL/storage/v1/object/e-commerce/$path" \
    -H "apikey: $KEY" -H "Authorization: Bearer $KEY" \
    -H "Content-Type: image/jpeg" -H "x-upsert: true" -H "Cache-Control: max-age=3600" \
    --data-binary @"$f")
  if [[ "$code" == 200 ]]; then
    ok=$((ok + 1))
    VALUES+=("('$ean', '$VITE_SUPABASE_URL/storage/v1/object/public/e-commerce/$path')")
  else
    failed=$((failed + 1))
    echo "FAIL   $name (HTTP $code)"
  fi
done

echo "uploaded $ok, failed $failed"
[[ $ok -gt 0 ]] || exit 1

SQL="update public.products p set image_url = v.url, updated_at = now()
     from (values $(IFS=,; echo "${VALUES[*]}")) as v(ean, url)
     where p.shop_id = '$SHOP' and p.ean = v.ean"
q "$SQL"
[[ $failed -eq 0 ]] || exit 1
