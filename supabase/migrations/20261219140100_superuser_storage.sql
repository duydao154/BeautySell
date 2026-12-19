-- Product image uploads: the shop's owner or any superuser may write under {shop_id}/...
-- Kept apart from 20261219140000_superuser.sql because the SQL test harness has no storage schema.

begin;

drop policy if exists "Shop owners upload product images" on storage.objects;
drop policy if exists "Shop owners update product images" on storage.objects;
drop policy if exists "Shop owners delete product images" on storage.objects;

create policy "Shop owners upload product images"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] in (
    select id::text from public.shops where public.is_shop_owner(id)
  )
);

create policy "Shop owners update product images"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] in (
    select id::text from public.shops where public.is_shop_owner(id)
  )
);

create policy "Shop owners delete product images"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] in (
    select id::text from public.shops where public.is_shop_owner(id)
  )
);

commit;
