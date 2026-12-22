-- CVlink : base multi-sociétés, tous pays (Supabase, PostgreSQL 15+).
--
-- Principes
--  * Une ligne métier appartient à UNE organisation. La sécurité au niveau des lignes (RLS) l'impose dans la base.
--  * Les clés étrangères incluent l'organisation : impossible de rattacher une ligne au candidat d'une autre société.
--  * Le CV complet et l'identité (cv_sources, candidats_prives) sont INVISIBLES depuis le navigateur : serveur seulement.
--  * Le rôle vit dans la table `membres`, jamais dans des métadonnées modifiables par l'utilisateur.
--  * Pays, langue et devise sont prévus partout où ils comptent.

create schema if not exists prive;
revoke all on schema prive from public;

-- ---------------------------------------------------------------- Référentiel
create table public.pays (
  code    text primary key check (code ~ '^[A-Z]{2}$'),
  nom_fr  text not null,
  nom_en  text not null,
  devise  text check (devise ~ '^[A-Z]{3}$'),
  langue  text check (langue ~ '^[a-z]{2,3}$'),
  -- Vrai seulement quand les règles du pays (droit du travail, données, habilitations) ont été vérifiées.
  ouvert  boolean not null default false
);

-- ---------------------------------------------------------------- Sociétés et comptes
create table public.organisations (
  id                 uuid primary key default gen_random_uuid(),
  nom                text not null check (char_length(trim(nom)) between 2 and 120),
  pays               text not null references public.pays(code),
  langue             text not null default 'fr' check (langue ~ '^[a-z]{2,3}$'),
  devise             text not null default 'EUR' check (devise ~ '^[A-Z]{3}$'),
  fuseau             text not null default 'Europe/Paris',
  rayon_defaut_km    integer default 20 check (rayon_defaut_km between 1 and 1000),
  rayon_max_km       integer check (rayon_max_km between 1 and 1000),
  conservation_mois  integer not null default 24 check (conservation_mois between 1 and 60),
  cree_le            timestamptz not null default now(),
  modifie_le         timestamptz not null default now()
);

create table public.membres (
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  utilisateur_id  uuid not null references auth.users(id) on delete cascade,
  role            text not null check (role in ('administrateur', 'recruteur', 'lecture')),
  cree_le         timestamptz not null default now(),
  primary key (organisation_id, utilisateur_id)
);
create index membres_utilisateur on public.membres (utilisateur_id);

create table public.invitations (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  email           text not null check (email = lower(email) and email like '%_@_%'),
  role            text not null check (role in ('administrateur', 'recruteur', 'lecture')),
  expire_le       timestamptz not null default now() + interval '7 days',
  acceptee_le     timestamptz,
  cree_le         timestamptz not null default now(),
  unique (organisation_id, email)
);

-- Écrite par le serveur seulement (paiement).
create table public.abonnements (
  organisation_id uuid primary key references public.organisations(id) on delete cascade,
  formule         text not null default 'essai' check (formule in ('essai', 'essentiel', 'pro', 'reseau')),
  statut          text not null default 'essai' check (statut in ('essai', 'actif', 'impaye', 'resilie')),
  fin_periode     timestamptz not null default now() + interval '14 days',
  reference_paiement text
);

-- ---------------------------------------------------------------- Candidats
create table public.candidats (
  id               uuid primary key default gen_random_uuid(),
  organisation_id  uuid not null references public.organisations(id) on delete cascade,
  reference_source text,
  -- Prénom seul, tous alphabets ; ni chiffre ni espace.
  prenom           text not null check (prenom ~ '^[[:alpha:]][[:alpha:]''’-]*$' and char_length(prenom) <= 40),
  langue_cv        text check (langue_cv ~ '^[a-z]{2,3}$'),
  pays             text references public.pays(code),
  -- Département, province, canton, État… (France : code INSEE)
  subdivision      text check (char_length(subdivision) <= 20),
  -- Position au niveau de la commune, arrondie au centième (environ 1 km), jamais l'adresse.
  latitude         numeric(5,2) check (latitude between -90 and 90),
  longitude        numeric(6,2) check (longitude between -180 and 180),
  disponible       boolean not null default true,
  disponible_le    date,
  -- RGPD : information du candidat et date de suppression
  informe_le       timestamptz,
  a_supprimer_le   date,
  cree_le          timestamptz not null default now(),
  modifie_le       timestamptz not null default now(),
  unique (organisation_id, id),
  unique (organisation_id, reference_source),
  check ((latitude is null) = (longitude is null))
);
create index candidats_zone on public.candidats (organisation_id, pays, subdivision);
create index candidats_position on public.candidats (organisation_id, latitude);
create index candidats_suppression on public.candidats (a_supprimer_le) where a_supprimer_le is not null;

create table public.candidats_prives (
  candidat_id     uuid primary key,
  organisation_id uuid not null,
  nom             text, email text, telephone text, adresse text,
  foreign key (organisation_id, candidat_id) references public.candidats (organisation_id, id) on delete cascade
);
create index candidats_prives_org on public.candidats_prives (organisation_id, candidat_id);

create table public.cv_sources (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  candidat_id     uuid not null,
  format          text not null,
  chemin_fichier  text,
  texte_brut      text not null,
  confiance_lecture real check (confiance_lecture between 0 and 1),
  cree_le         timestamptz not null default now(),
  foreign key (organisation_id, candidat_id) references public.candidats (organisation_id, id) on delete cascade
);
create index cv_sources_candidat on public.cv_sources (organisation_id, candidat_id);

-- Fiche nettoyée : la seule chose que l'agent et les recruteurs voient.
create table public.profils (
  candidat_id     uuid primary key,
  organisation_id uuid not null,
  fiche           jsonb not null check (jsonb_typeof(fiche) = 'object'),
  texte_recherche text not null default '',
  recherche       tsvector generated always as (to_tsvector('simple', texte_recherche)) stored,
  alerte          text,
  verifie_par     uuid references auth.users(id) on delete set null,
  verifie_le      timestamptz,
  modifie_le      timestamptz not null default now(),
  foreign key (organisation_id, candidat_id) references public.candidats (organisation_id, id) on delete cascade
);
create index profils_org on public.profils (organisation_id, candidat_id);
create index profils_recherche on public.profils using gin (recherche);
create index profils_verifie_par on public.profils (verifie_par);

-- ---------------------------------------------------------------- Demandes, liens, apprentissage
create table public.demandes (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  cree_par        uuid default auth.uid() references auth.users(id) on delete set null,
  texte           text not null check (char_length(texte) between 8 and 5000),
  lieu            text,
  pays            text references public.pays(code),
  latitude        double precision check (latitude between -90 and 90),
  longitude       double precision check (longitude between -180 and 180),
  rayon_km        integer check (rayon_km between 1 and 1000),
  zones           text[] not null default '{}',
  cree_le         timestamptz not null default now(),
  unique (organisation_id, id)
);
create index demandes_org on public.demandes (organisation_id, cree_le desc);
create index demandes_cree_par on public.demandes (cree_par);
create index demandes_pays on public.demandes (pays);

create table public.liens_fiches (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  candidat_id     uuid not null,
  empreinte       text not null unique,   -- SHA-256 du jeton ; le jeton n'est jamais gardé
  expire_le       timestamptz not null,
  revoque_le      timestamptz,
  ouvertures      integer not null default 0,
  derniere_ouverture timestamptz,
  cree_le         timestamptz not null default now(),
  foreign key (organisation_id, candidat_id) references public.candidats (organisation_id, id) on delete cascade
);
create index liens_candidat on public.liens_fiches (organisation_id, candidat_id);

create table public.evenements (
  id              bigint generated always as identity primary key,
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  utilisateur_id  uuid default auth.uid() references auth.users(id) on delete set null,
  demande_id      uuid,
  candidat_id     uuid,
  type            text not null check (type in ('demande_recue', 'profils_proposes', 'profil_garde', 'profil_retire',
                    'profil_ajoute', 'bloc_envoye', 'fiche_ouverte', 'entretien_obtenu', 'candidat_place', 'alerte_securite')),
  motif           text check (motif in ('metier', 'habilitation', 'dispo', 'experience', 'autre')),
  caracteristiques jsonb not null default '{}'::jsonb,
  cree_le         timestamptz not null default now(),
  foreign key (organisation_id, demande_id) references public.demandes (organisation_id, id) on delete cascade,
  foreign key (organisation_id, candidat_id) references public.candidats (organisation_id, id) on delete cascade
);
create index evenements_org on public.evenements (organisation_id, type, cree_le desc);
create index evenements_demande on public.evenements (organisation_id, demande_id);
create index evenements_candidat on public.evenements (organisation_id, candidat_id);
create index evenements_utilisateur on public.evenements (utilisateur_id);

create table public.glossaire (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  langue          text not null default 'fr' check (langue ~ '^[a-z]{2,3}$'),
  terme           text not null check (char_length(terme) between 2 and 80),
  equivalent      text not null check (char_length(equivalent) between 2 and 80),
  valide_par      uuid references auth.users(id) on delete set null,
  valide_le       timestamptz,
  cree_le         timestamptz not null default now(),
  unique (organisation_id, langue, terme, equivalent)
);
create index glossaire_valide_par on public.glossaire (valide_par);

-- Tri appris, un par société : écrit par le serveur après contrôle.
create table public.modeles_tri (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  poids           jsonb not null,
  exactitude      real not null check (exactitude between 0 and 1),
  decisions       integer not null check (decisions >= 30),
  actif           boolean not null default false,
  cree_le         timestamptz not null default now()
);
create unique index modeles_tri_actif on public.modeles_tri (organisation_id) where actif;
create index modeles_tri_org on public.modeles_tri (organisation_id);

-- ---------------------------------------------------------------- Fonctions de contrôle
create function prive.est_membre(org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membres m where m.organisation_id = org and m.utilisateur_id = (select auth.uid()))
$$;
create function prive.peut_ecrire(org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membres m where m.organisation_id = org and m.utilisateur_id = (select auth.uid()) and m.role in ('administrateur', 'recruteur'))
$$;
create function prive.est_admin(org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membres m where m.organisation_id = org and m.utilisateur_id = (select auth.uid()) and m.role = 'administrateur')
$$;
create function prive.horodater() returns trigger language plpgsql set search_path = '' as $$
begin new.modifie_le := now(); return new; end $$;
create trigger organisations_maj before update on public.organisations for each row execute function prive.horodater();
create trigger candidats_maj before update on public.candidats for each row execute function prive.horodater();
create trigger profils_maj before update on public.profils for each row execute function prive.horodater();

-- Une ligne ne change jamais de société.
create function prive.societe_figee() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.organisation_id is distinct from old.organisation_id then raise exception 'Une ligne ne peut pas changer de société.'; end if;
  return new;
end $$;
do $$ declare t text; begin
  foreach t in array array['membres','invitations','candidats','candidats_prives','cv_sources','profils','demandes','liens_fiches','evenements','glossaire','modeles_tri','abonnements'] loop
    execute format('create trigger societe_figee before update on public.%I for each row execute function prive.societe_figee()', t);
  end loop;
end $$;

-- Une société garde toujours au moins un administrateur (sauf si elle est supprimée).
create function prive.garder_un_admin() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.role <> 'administrateur' or (tg_op = 'UPDATE' and new.role = 'administrateur') then return coalesce(new, old); end if;
  -- Le verrou évite que deux administrateurs partent au même moment. Société en cours de suppression : rien à protéger.
  perform 1 from public.organisations where id = old.organisation_id for update;
  if not found then return coalesce(new, old); end if;
  if not exists (select 1 from public.membres where organisation_id = old.organisation_id and role = 'administrateur' and utilisateur_id <> old.utilisateur_id) then
    raise exception 'Nommez un autre administrateur avant de retirer celui-ci.';
  end if;
  return coalesce(new, old);
end $$;
create trigger garder_un_admin before update or delete on public.membres for each row execute function prive.garder_un_admin();

-- ---------------------------------------------------------------- Fonctions appelées par l'application
create function public.creer_organisation(p_nom text, p_pays text, p_langue text default 'fr') returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_devise text; moi uuid := auth.uid();
begin
  if moi is null then raise exception 'Connexion requise.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(moi::text, 0));
  if (select count(*) from public.membres where utilisateur_id = moi and role = 'administrateur') >= 5 then raise exception 'Limite de 5 sociétés par compte.'; end if;
  select coalesce(devise, 'EUR') into v_devise from public.pays where code = upper(p_pays);
  if not found then raise exception 'Pays inconnu.'; end if;
  insert into public.organisations (nom, pays, langue, devise) values (trim(p_nom), upper(p_pays), lower(p_langue), v_devise) returning id into v_id;
  insert into public.membres values (v_id, moi, 'administrateur');
  insert into public.abonnements (organisation_id) values (v_id);
  return v_id;
end $$;

-- L'invitation n'est valable que pour l'adresse invitée, une fois confirmée.
create function public.accepter_invitation(p_invitation uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare inv public.invitations; moi uuid := auth.uid(); mon_email text;
begin
  select lower(email) into mon_email from auth.users where id = moi and email_confirmed_at is not null;
  select * into inv from public.invitations where id = p_invitation and email = mon_email and acceptee_le is null and expire_le > now() for update;
  if not found then raise exception 'Invitation introuvable ou expirée.'; end if;
  insert into public.membres values (inv.organisation_id, moi, inv.role) on conflict do nothing;
  update public.invitations set acceptee_le = now() where id = inv.id;
  return inv.organisation_id;
end $$;

-- Distance à vol d'oiseau en km (haversine).
create function public.distance_km(lat1 double precision, lon1 double precision, lat2 double precision, lon2 double precision) returns double precision
language sql immutable parallel safe set search_path = '' as $$
  select 2 * 6371.0088 * asin(least(1, sqrt(sin(radians(lat2 - lat1) / 2) ^ 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(radians(lon2 - lon1) / 2) ^ 2)))
$$;

-- Filtre de zone, partout dans le monde. RLS s'applique : on ne voit que sa société.
--  rayon : cercle autour du point ; zones : « BE » (pays entier) ou « FR-64 » (subdivision) ; ni l'un ni l'autre : tous.
create function public.candidats_dans_zone(p_organisation uuid, p_lat double precision default null, p_lon double precision default null,
  p_rayon_km integer default null, p_zones text[] default null)
returns table (candidat_id uuid, distance_km double precision)
language plpgsql stable security invoker set search_path = '' as $$
begin
  if p_rayon_km is not null and (p_lat is null or p_lon is null or p_rayon_km not between 1 and 1000) then raise exception 'Rayon ou lieu invalide.'; end if;
  if p_rayon_km is not null and p_zones is not null then raise exception 'Choisissez un rayon ou des zones, pas les deux.'; end if;
  if p_rayon_km > (select o.rayon_max_km from public.organisations o where o.id = p_organisation) then raise exception 'Rayon supérieur au plafond de la société.'; end if;
  return query
  select c.id, d.km from public.candidats c
  cross join lateral (select public.distance_km(p_lat, p_lon, c.latitude::float8, c.longitude::float8) as km) d
  where c.organisation_id = p_organisation and c.disponible
    and (p_rayon_km is null or (c.latitude between (p_lat - p_rayon_km / 111.0)::numeric and (p_lat + p_rayon_km / 111.0)::numeric and d.km <= p_rayon_km))
    and (p_zones is null or c.pays = any (p_zones) or (c.pays || '-' || c.subdivision) = any (p_zones))
  order by d.km nulls last, c.id;
end $$;

-- Lien privé : renvoie le jeton UNE seule fois ; la base ne garde que son empreinte.
create function public.creer_lien_fiche(p_candidat uuid, p_jours integer default 14) returns text
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; jeton text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if p_jours is null or p_jours not between 1 and 60 then raise exception 'Durée entre 1 et 60 jours.'; end if;
  select p.organisation_id into v_org from public.profils p where p.candidat_id = p_candidat and p.verifie_le is not null;
  if v_org is null or not prive.peut_ecrire(v_org) then raise exception 'Fiche introuvable ou pas encore vérifiée.'; end if;
  insert into public.liens_fiches (organisation_id, candidat_id, empreinte, expire_le)
  values (v_org, p_candidat, encode(sha256(convert_to(jeton, 'UTF8')), 'hex'), now() + make_interval(days => p_jours));
  return jeton;
end $$;

-- Ouverture d'un lien sans compte : prénom et fiche nettoyée seulement.
create function public.ouvrir_lien_fiche(p_jeton text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_cand uuid; v jsonb;
begin
  update public.liens_fiches set ouvertures = ouvertures + 1, derniere_ouverture = now()
  where empreinte = encode(sha256(convert_to(coalesce(p_jeton, ''), 'UTF8')), 'hex') and revoque_le is null and expire_le > now()
  returning organisation_id, candidat_id into v_org, v_cand;
  if v_cand is null then return null; end if;
  select jsonb_build_object('prenom', c.prenom, 'fiche', p.fiche) into v
  from public.candidats c join public.profils p on p.candidat_id = c.id where c.id = v_cand and p.verifie_le is not null;
  if v is not null then insert into public.evenements (organisation_id, candidat_id, type, utilisateur_id) values (v_org, v_cand, 'fiche_ouverte', null); end if;
  return v;
end $$;

-- Une fiche modifiée doit être revérifiée, et la vérification est signée par la personne connectée.
create function prive.signer_verification() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.fiche is distinct from old.fiche and new.verifie_le is not distinct from old.verifie_le then new.verifie_le := null; end if;
  if new.verifie_le is null then new.verifie_par := null;
  elsif tg_op = 'INSERT' or new.verifie_le is distinct from old.verifie_le then new.verifie_le := now(); new.verifie_par := auth.uid();
  end if;
  return new;
end $$;
create trigger signer_verification before insert or update on public.profils for each row execute function prive.signer_verification();

-- Suppression des candidats arrivés à échéance : à lancer chaque nuit par le serveur.
create function prive.purger_candidats() returns integer language plpgsql security definer set search_path = '' as $$
declare n integer; begin
  delete from public.candidats c using public.organisations o where o.id = c.organisation_id
    and (c.a_supprimer_le <= current_date or c.modifie_le < now() - make_interval(months => o.conservation_mois));
  get diagnostics n = row_count; return n;
end $$;

-- ---------------------------------------------------------------- Droits et RLS
do $$ declare t text; begin
  foreach t in array array['pays','organisations','membres','invitations','abonnements','candidats','candidats_prives','cv_sources','profils','demandes','liens_fiches','evenements','glossaire','modeles_tri'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

grant select on public.pays, public.organisations, public.membres, public.invitations, public.abonnements, public.candidats, public.profils,
  public.demandes, public.evenements, public.glossaire, public.modeles_tri to authenticated;
grant update (nom, langue, devise, fuseau, rayon_defaut_km, rayon_max_km, conservation_mois) on public.organisations to authenticated;
grant delete on public.organisations to authenticated;
grant update (role), delete on public.membres to authenticated;
grant insert (organisation_id, email, role), delete on public.invitations to authenticated;
grant insert, update, delete on public.candidats, public.profils, public.demandes, public.glossaire to authenticated;
grant insert (organisation_id, demande_id, candidat_id, type, motif, caracteristiques) on public.evenements to authenticated;
grant select (id, organisation_id, candidat_id, expire_le, revoque_le, ouvertures, derniere_ouverture, cree_le), update (revoque_le), delete on public.liens_fiches to authenticated;

create policy lire on public.pays for select to authenticated using (true);
create policy lire on public.organisations for select to authenticated using ((select prive.est_membre(id)));
create policy modifier on public.organisations for update to authenticated using ((select prive.est_admin(id))) with check ((select prive.est_admin(id)));
create policy supprimer on public.organisations for delete to authenticated using ((select prive.est_admin(id)));
create policy lire on public.membres for select to authenticated using ((select prive.est_membre(organisation_id)));
create policy modifier on public.membres for update to authenticated using ((select prive.est_admin(organisation_id))) with check ((select prive.est_admin(organisation_id)));
create policy retirer on public.membres for delete to authenticated using ((select prive.est_admin(organisation_id)) or utilisateur_id = (select auth.uid()));
create policy lire on public.invitations for select to authenticated using ((select prive.est_admin(organisation_id)));
create policy inviter on public.invitations for insert to authenticated with check ((select prive.est_admin(organisation_id)));
create policy annuler on public.invitations for delete to authenticated using ((select prive.est_admin(organisation_id)));
create policy lire on public.abonnements for select to authenticated using ((select prive.est_admin(organisation_id)));
create policy lire on public.modeles_tri for select to authenticated using ((select prive.est_membre(organisation_id)));
create policy lire on public.evenements for select to authenticated using ((select prive.est_membre(organisation_id)));
create policy ajouter on public.evenements for insert to authenticated with check ((select prive.peut_ecrire(organisation_id)) and utilisateur_id = (select auth.uid()));
create policy lire on public.liens_fiches for select to authenticated using ((select prive.est_membre(organisation_id)));
create policy revoquer on public.liens_fiches for update to authenticated using ((select prive.peut_ecrire(organisation_id))) with check ((select prive.peut_ecrire(organisation_id)));
create policy supprimer on public.liens_fiches for delete to authenticated using ((select prive.peut_ecrire(organisation_id)));
do $$ declare t text; begin
  foreach t in array array['candidats','profils','demandes','glossaire'] loop
    execute format('create policy lire on public.%I for select to authenticated using ((select prive.est_membre(organisation_id)))', t);
    execute format('create policy ajouter on public.%I for insert to authenticated with check ((select prive.peut_ecrire(organisation_id)))', t);
    execute format('create policy modifier on public.%I for update to authenticated using ((select prive.peut_ecrire(organisation_id))) with check ((select prive.peut_ecrire(organisation_id)))', t);
    execute format('create policy supprimer on public.%I for delete to authenticated using ((select prive.peut_ecrire(organisation_id)))', t);
  end loop;
end $$;
-- candidats_prives et cv_sources : aucune règle, donc aucun accès depuis le navigateur. C'est voulu.

grant usage on schema prive to authenticated, service_role;
revoke all on all functions in schema prive from public;
grant execute on function prive.est_membre(uuid), prive.peut_ecrire(uuid), prive.est_admin(uuid) to authenticated, service_role;
grant execute on function prive.purger_candidats() to service_role;
revoke all on function public.creer_organisation(text, text, text), public.accepter_invitation(uuid), public.creer_lien_fiche(uuid, integer),
  public.ouvrir_lien_fiche(text), public.candidats_dans_zone(uuid, double precision, double precision, integer, text[]),
  public.distance_km(double precision, double precision, double precision, double precision) from public, anon, authenticated;
grant execute on function public.creer_organisation(text, text, text), public.accepter_invitation(uuid), public.creer_lien_fiche(uuid, integer),
  public.candidats_dans_zone(uuid, double precision, double precision, integer, text[]),
  public.distance_km(double precision, double precision, double precision, double precision) to authenticated, service_role;
grant execute on function public.ouvrir_lien_fiche(text) to anon, authenticated, service_role;
