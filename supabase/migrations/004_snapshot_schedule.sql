-- Every 15 minutes, ask the app to record a snapshot (Supabase pg_cron + pg_net).
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'plemenito-snapshot',
  '*/15 * * * *',
  $$ select net.http_get('https://plemenito.vercel.app/api/snapshot') $$
);
