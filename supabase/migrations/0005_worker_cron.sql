-- 0005 Worker-Takt: pg_cron ruft jede Minute /api/worker/tick (Vercel) auf, aber nur wenn Jobs anstehen.
-- Geheimnisse liegen in Supabase Vault, NICHT in diesem Repo. Einmalig je Umgebung anlegen:
--   select vault.create_secret('<WORKER_SECRET, identisch mit Vercel-Env>', 'mso_worker_secret');
--   select vault.create_secret('https://<host>/api/worker/tick', 'mso_worker_tick_url');
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

create or replace function app.worker_tick() returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secret text;
begin
  if not exists (select 1 from app.jobs where state in ('queued','retry_wait','running')) then return null; end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'mso_worker_tick_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'mso_worker_secret';
  if v_url is null or v_secret is null then return null; end if;
  return net.http_post(url := v_url, headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json'),
                       body := '{}'::jsonb, timeout_milliseconds := 55000);
end $$;
revoke all on function app.worker_tick() from public, anon, authenticated;

select cron.schedule('mso-worker-tick', '* * * * *', $$select app.worker_tick()$$);
