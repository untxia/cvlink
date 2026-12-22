-- Chaque nuit : efface les candidats arrivés à échéance, puis leurs fichiers (par la fonction `api`).
-- Ne fait rien là où pg_cron et pg_net n'existent pas (base de test).
do $$ begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron') or not exists (select 1 from pg_available_extensions where name = 'pg_net') then return; end if;
  create extension if not exists pg_cron;
  create extension if not exists pg_net with schema extensions;
  perform cron.schedule('cvlink-purge', '17 2 * * *', 'select prive.purger_candidats()');
  perform cron.schedule('cvlink-fichiers', '27 2 * * *', $tache$
    select net.http_post(url := 'https://ilnyyhclmvxksqlnzxvr.supabase.co/functions/v1/api/nettoyer', body := '{}'::jsonb,
      headers := jsonb_build_object('content-type', 'application/json', 'x-cvlink-tache', (select valeur from prive.reglages where cle = 'secret_taches')))
  $tache$);
end $$;
