-- Verrou des comptes : tant qu'il est fermé, personne ne peut créer de compte, même en appelant l'API directement.
-- Ouvrir : update prive.ouverture set inscriptions = true;   Refermer : update prive.ouverture set inscriptions = false;
create table prive.ouverture (
  unique_ligne boolean primary key default true check (unique_ligne),
  inscriptions boolean not null default false
);
alter table prive.ouverture enable row level security;
revoke all on prive.ouverture from public, anon, authenticated;
insert into prive.ouverture default values;

create function prive.verifier_inscriptions() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce((select o.inscriptions from prive.ouverture o), false) then raise exception 'Les comptes CVlink ne sont pas encore ouverts.'; end if;
  return new;
end $$;
revoke all on function prive.verifier_inscriptions() from public;
create trigger cvlink_inscriptions before insert on auth.users for each row execute function prive.verifier_inscriptions();
