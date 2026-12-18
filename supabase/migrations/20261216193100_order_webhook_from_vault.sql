-- Replace the notify_oder database webhook, which had the service_role JWT
-- written into its trigger definition, with a trigger that reads the key
-- from Supabase Vault at call time.
--
-- Apply AFTER rotating the leaked key and storing the new one in Vault:
--
--   select vault.create_secret('<sb_secret_... key>', 'send_mail_service_key');
--
-- The request matches what the dashboard webhook sent (same URL, headers,
-- payload shape and 5s timeout), so the send_mail edge function needs no change.

begin;

drop trigger if exists notify_oder on public.orders;

create or replace function public.notify_order_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text;
begin
  select decrypted_secret into v_key
  from vault.decrypted_secrets
  where name = 'send_mail_service_key';

  -- Never block order creation because the mail hook is not configured.
  if v_key is null then
    raise warning 'notify_order_created: vault secret send_mail_service_key missing, email skipped';
    return new;
  end if;

  perform net.http_post(
    url := 'https://oyhcgukyttereyhspput.supabase.co/functions/v1/send_mail',
    -- Works with a secret key (sb_secret_...) or a legacy service_role JWT;
    -- the Edge Functions verify_jwt check accepts either on both headers.
    headers := jsonb_build_object(
      'Content-type', 'application/json',
      'apikey', v_key,
      'Authorization', 'Bearer ' || v_key
    ),
    body := jsonb_build_object(
      'type', 'INSERT',
      'table', tg_table_name,
      'schema', tg_table_schema,
      'record', to_jsonb(new),
      'old_record', null
    ),
    timeout_milliseconds := 5000
  );

  return new;
end;
$$;

revoke execute on function public.notify_order_created() from public, anon, authenticated;

create trigger notify_order_created
  after insert on public.orders
  for each row execute function public.notify_order_created();

commit;
