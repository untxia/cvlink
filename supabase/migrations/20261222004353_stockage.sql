-- Fichiers de CV : dossier privé, 10 Mo au plus, rangés par société (« <organisation>/<fichier> »).
-- Dépôt par un recruteur ; lecture par le serveur seulement, car le fichier contient l'identité complète.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cv', 'cv', false, 10485760, array['application/pdf', 'text/plain', 'text/html', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do nothing;

create function prive.organisation_du_chemin(chemin text) returns uuid language sql immutable set search_path = '' as $$
  select case when split_part(chemin, '/', 1) ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then split_part(chemin, '/', 1)::uuid end
$$;
revoke all on function prive.organisation_du_chemin(text) from public;
grant execute on function prive.organisation_du_chemin(text) to authenticated, service_role;

create policy cv_deposer on storage.objects for insert to authenticated
  with check (bucket_id = 'cv' and (select prive.peut_ecrire(prive.organisation_du_chemin(name))));
