-- Import des CV (dossier ou boîte mail) et recherche par l'agent.
--  * Le navigateur ne voit jamais l'identité, le texte complet ni le nom des fichiers : tout passe par la fonction `api`.
--  * Un même fichier n'est enregistré qu'une fois par société. Un nouveau CV de la même personne remplace sa fiche.

update storage.buckets set allowed_mime_types = array['application/pdf', 'text/plain', 'text/html', 'image/jpeg', 'image/png',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.oasis.opendocument.text'] where id = 'cv';

create table public.imports (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  candidat_id     uuid,
  empreinte       text not null check (empreinte ~ '^[0-9a-f]{64}$'),
  source          text not null check (source in ('dossier', 'mail')),
  type_candidature text not null default 'inconnue' check (type_candidature in ('annonce', 'spontanee', 'inconnue')),
  statut          text not null check (statut in ('enregistre', 'ocr_requis')),
  a_relire        boolean not null default true,
  chemin_fichier  text,
  cree_le         timestamptz not null default now(),
  unique (organisation_id, empreinte),
  foreign key (organisation_id, candidat_id) references public.candidats (organisation_id, id) on delete cascade
);
create index imports_candidat on public.imports (organisation_id, candidat_id);
create index imports_statut on public.imports (organisation_id, statut, cree_le desc);

-- Lecture complète pour la recherche (missions, employeurs) : serveur seulement.
create table public.profils_agent (
  candidat_id     uuid primary key,
  organisation_id uuid not null,
  profil          jsonb not null check (jsonb_typeof(profil) = 'object'),
  foreign key (organisation_id, candidat_id) references public.candidats (organisation_id, id) on delete cascade
);
create index profils_agent_org on public.profils_agent (organisation_id, candidat_id);

-- Une adresse de réception par société. Le code est secret : il désigne la société.
create table public.receptions (
  organisation_id uuid primary key references public.organisations(id) on delete cascade,
  code            text not null unique default replace(gen_random_uuid()::text, '-', '') check (code ~ '^[0-9a-f]{32}$'),
  active          boolean not null default false,
  accord_le       timestamptz,
  accord_par      uuid references auth.users(id) on delete set null,
  dernier_mail_le timestamptz,
  cree_le         timestamptz not null default now()
);
create index receptions_accord_par on public.receptions (accord_par);

-- Fichiers à effacer du stockage après la suppression d'un candidat.
create table public.fichiers_a_supprimer (
  chemin  text primary key,
  cree_le timestamptz not null default now()
);

do $$ declare t text; begin
  foreach t in array array['imports', 'profils_agent', 'receptions', 'fichiers_a_supprimer'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  foreach t in array array['imports', 'profils_agent', 'receptions'] loop
    execute format('create trigger societe_figee before update on public.%I for each row execute function prive.societe_figee()', t);
  end loop;
end $$;

-- Le chemin du fichier reste caché.
grant select (id, organisation_id, candidat_id, source, type_candidature, statut, a_relire, cree_le) on public.imports to authenticated;
create policy lire on public.imports for select to authenticated using ((select prive.est_membre(organisation_id)));
grant select (organisation_id, code, active, accord_le, dernier_mail_le) on public.receptions to authenticated;
create policy lire on public.receptions for select to authenticated using ((select prive.est_admin(organisation_id)));
-- profils_agent et fichiers_a_supprimer : aucune règle, donc aucun accès depuis le navigateur. C'est voulu.

create function prive.noter_fichier_a_supprimer() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.chemin_fichier is not null then insert into public.fichiers_a_supprimer (chemin) values (old.chemin_fichier) on conflict do nothing; end if;
  return old;
end $$;
create trigger effacer_fichier after delete on public.cv_sources for each row execute function prive.noter_fichier_a_supprimer();
create trigger effacer_fichier after delete on public.imports for each row execute function prive.noter_fichier_a_supprimer();

-- L'administrateur ouvre ou ferme la réception des mails. L'ouverture vaut accord, daté et signé.
create function public.regler_reception(p_organisation uuid, p_active boolean, p_nouveau_code boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not prive.est_admin(p_organisation) then raise exception 'Réservé à l''administrateur de la société.'; end if;
  insert into public.receptions (organisation_id) values (p_organisation) on conflict do nothing;
  update public.receptions set active = coalesce(p_active, false),
    accord_le = case when p_active and not active then now() else accord_le end,
    accord_par = case when p_active and not active then auth.uid() else accord_par end,
    code = case when p_nouveau_code then replace(gen_random_uuid()::text, '-', '') else code end
  where organisation_id = p_organisation;
end $$;

-- Valide d'un coup les fiches bien lues, sans alerte de lecture. Les autres se relisent une par une.
create function public.valider_fiches_sures(p_organisation uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if not prive.peut_ecrire(p_organisation) then raise exception 'Droit insuffisant.'; end if;
  update public.profils p set verifie_le = now() where p.organisation_id = p_organisation and p.verifie_le is null
    and exists (select 1 from public.imports i where i.organisation_id = p.organisation_id and i.candidat_id = p.candidat_id)
    and not exists (select 1 from public.imports i where i.organisation_id = p.organisation_id and i.candidat_id = p.candidat_id and i.a_relire);
  get diagnostics n = row_count; return n;
end $$;

-- Enregistre un CV lu : candidat, identité à part, fiche, lecture pour la recherche, journal. Tout ou rien.
create function public.enregistrer_cv(p_organisation uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  deja public.imports; v_cand uuid; v_prenom text := p->>'prenom'; v_email text := nullif(p->'prive'->>'email', '');
  v_mois integer; v_statut text; nb integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_organisation::text, 1));
  select conservation_mois into v_mois from public.organisations where id = p_organisation;
  if not found then raise exception 'Société inconnue.'; end if;

  select * into deja from public.imports where organisation_id = p_organisation and empreinte = p->>'empreinte';
  if found and (deja.statut = 'enregistre' or p->>'statut' = 'ocr_requis') then
    return jsonb_build_object('statut', 'doublon', 'candidat_id', deja.candidat_id);
  end if;

  select statut into v_statut from public.abonnements where organisation_id = p_organisation;
  select count(*) into nb from public.imports where organisation_id = p_organisation;
  if coalesce(v_statut, 'essai') = 'essai' and nb >= 500 and deja.id is null then raise exception 'Limite de 500 CV atteinte pendant l''essai.'; end if;

  if p->>'statut' = 'ocr_requis' then
    insert into public.imports (organisation_id, empreinte, source, type_candidature, statut, chemin_fichier)
    values (p_organisation, p->>'empreinte', p->>'source', coalesce(p->>'type_candidature', 'inconnue'), 'ocr_requis', p->>'chemin');
    return jsonb_build_object('statut', 'ocr_requis');
  end if;

  -- Même e-mail et même prénom : c'est la même personne, sa fiche est mise à jour.
  if v_email is not null then
    select c.id into v_cand from public.candidats c join public.candidats_prives s on s.candidat_id = c.id
    where c.organisation_id = p_organisation and s.email = v_email and c.prenom = v_prenom limit 1;
  end if;
  if v_cand is null then
    insert into public.candidats (organisation_id, prenom, langue_cv, pays, subdivision, latitude, longitude, disponible_le, a_supprimer_le)
    values (p_organisation, v_prenom, p->>'langue', p->>'pays', p->>'subdivision', (p->>'latitude')::numeric, (p->>'longitude')::numeric,
      (p->>'disponible_le')::date, (current_date + make_interval(months => v_mois))::date)
    returning id into v_cand;
    v_statut := 'enregistre';
  else
    update public.candidats set langue_cv = p->>'langue', disponible = true, disponible_le = (p->>'disponible_le')::date,
      pays = coalesce(p->>'pays', pays), subdivision = coalesce(p->>'subdivision', subdivision),
      latitude = case when p->>'latitude' is null then latitude else (p->>'latitude')::numeric end,
      longitude = case when p->>'latitude' is null then longitude else (p->>'longitude')::numeric end,
      a_supprimer_le = (current_date + make_interval(months => v_mois))::date
    where id = v_cand;
    v_statut := 'mis_a_jour';
  end if;

  insert into public.candidats_prives (candidat_id, organisation_id, nom, email, telephone)
  values (v_cand, p_organisation, nullif(p->'prive'->>'nom', ''), v_email, nullif(p->'prive'->>'telephone', ''))
  on conflict (candidat_id) do update set nom = coalesce(excluded.nom, public.candidats_prives.nom), email = coalesce(excluded.email, public.candidats_prives.email),
    telephone = coalesce(excluded.telephone, public.candidats_prives.telephone);
  insert into public.cv_sources (organisation_id, candidat_id, format, chemin_fichier, texte_brut, confiance_lecture)
  values (p_organisation, v_cand, p->>'format', p->>'chemin', p->>'texte', (p->>'confiance')::real);
  insert into public.profils (candidat_id, organisation_id, fiche, texte_recherche, alerte)
  values (v_cand, p_organisation, p->'fiche', coalesce(p->>'texte_recherche', ''), p->'fiche'->>'alerte')
  on conflict (candidat_id) do update set fiche = excluded.fiche, texte_recherche = excluded.texte_recherche, alerte = excluded.alerte, verifie_le = null;
  insert into public.profils_agent (candidat_id, organisation_id, profil) values (v_cand, p_organisation, p->'agent')
  on conflict (candidat_id) do update set profil = excluded.profil;

  -- La dernière lecture décide si la fiche est à relire.
  update public.imports set a_relire = false where organisation_id = p_organisation and candidat_id = v_cand;
  insert into public.imports (organisation_id, candidat_id, empreinte, source, type_candidature, statut, a_relire, chemin_fichier)
  values (p_organisation, v_cand, p->>'empreinte', p->>'source', coalesce(p->>'type_candidature', 'inconnue'), 'enregistre', coalesce((p->>'a_relire')::boolean, true), p->>'chemin')
  on conflict (organisation_id, empreinte) do update set candidat_id = excluded.candidat_id, statut = 'enregistre', a_relire = excluded.a_relire;
  return jsonb_build_object('statut', v_statut, 'candidat_id', v_cand);
end $$;

-- Secret partagé entre le nettoyage de nuit et la fonction `api`. Créé ici, jamais affiché.
create table prive.reglages (cle text primary key, valeur text not null);
insert into prive.reglages values ('secret_taches', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));
create function public.secret_taches_valide(p_secret text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from prive.reglages where cle = 'secret_taches' and valeur = p_secret)
$$;

revoke all on function prive.noter_fichier_a_supprimer() from public;
revoke all on function public.regler_reception(uuid, boolean, boolean), public.valider_fiches_sures(uuid), public.enregistrer_cv(uuid, jsonb),
  public.secret_taches_valide(text) from public, anon, authenticated;
grant execute on function public.regler_reception(uuid, boolean, boolean), public.valider_fiches_sures(uuid) to authenticated, service_role;
grant execute on function public.enregistrer_cv(uuid, jsonb), public.secret_taches_valide(text) to service_role;

-- Profils VÉRIFIÉS à examiner par l'agent, parmi les candidats retenus par le filtre de zone. Serveur seulement.
create function public.profils_pour_recherche(p_organisation uuid, p_candidats uuid[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'prenom', c.prenom, 'profil', a.profil) order by c.id), '[]'::jsonb)
  from public.candidats c
  join public.profils f on f.candidat_id = c.id and f.verifie_le is not null
  join public.profils_agent a on a.candidat_id = c.id
  where c.organisation_id = p_organisation and c.id = any (p_candidats)
$$;
revoke all on function public.profils_pour_recherche(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.profils_pour_recherche(uuid, uuid[]) to service_role;

-- Un scan en attente peut être écarté (pas un CV, illisible) ; son fichier est alors effacé.
grant delete on public.imports to authenticated;
create policy ecarter on public.imports for delete to authenticated using (statut = 'ocr_requis' and (select prive.peut_ecrire(organisation_id)));
