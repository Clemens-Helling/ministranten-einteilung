-- Supabase SQL Editor: run after vertretung.sql and after configuring the Edge Function secret.
-- Deploy "push" with JWT verification disabled; it authenticates app calls via PIN and cron calls via the worker secret.
-- Set PUSH_WORKER_SECRET in Edge Function "push", then store the same value and project URL in Vault:
--   select vault.create_secret('https://<project-ref>.supabase.co', 'push_project_url');
--   select vault.create_secret('<same-value-as-PUSH_WORKER_SECRET>', 'push_worker_secret');
-- Do not commit either value. This script can be rerun safely; it replaces the named cron job.

create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
declare existing_job bigint;
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'push_project_url')
     or not exists (select 1 from vault.decrypted_secrets where name = 'push_worker_secret') then
    raise exception 'Vault secrets push_project_url and push_worker_secret must be configured first';
  end if;

  select jobid into existing_job from cron.job where jobname = 'push-delivery-retry';
  if existing_job is not null then
    perform cron.unschedule(existing_job);
  end if;

  perform cron.schedule(
    'push-delivery-retry',
    '* * * * *',
    $job$
      select net.http_post(
        url := rtrim(
          (select decrypted_secret from vault.decrypted_secrets where name = 'push_project_url'),
          '/'
        ) || '/functions/v1/push',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-push-worker-secret',
          (select decrypted_secret from vault.decrypted_secrets where name = 'push_worker_secret')
        ),
        body := jsonb_build_object('action', 'retry')
      );
    $job$
  );
end $$;
