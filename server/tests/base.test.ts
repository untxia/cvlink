/** Base réelle (PostgreSQL embarqué) : cloisonnement entre deux sociétés, rôles, liens privés, zones du monde. */
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

const A = "00000000-0000-4000-8000-00000000000a", B = "00000000-0000-4000-8000-00000000000b", L = "00000000-0000-4000-8000-00000000000c";
let db: PGlite, orgA = "", orgB = "", candA = "", candB = "";
const dossier = new URL("../../supabase/migrations/", import.meta.url);

/** Exécute une requête comme le ferait l'API : rôle et utilisateur limités à la transaction. */
async function comme<T = Record<string, unknown>>(qui: string | null, sql: string, p: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('test.uid', $1, true)", [qui ?? ""]);
    await tx.exec(`set local role ${qui ? "authenticated" : "anon"}`);
    return (await tx.query<T>(sql, p)).rows;
  });
}

beforeAll(async () => {
  db = new PGlite();
  // Ce que Supabase fournit déjà.
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    create schema storage; create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
    alter table storage.objects enable row level security; grant usage on schema storage to authenticated, anon; grant all on storage.objects to authenticated, anon;`);
  for (const f of readdirSync(dossier).filter((x) => x.endsWith(".sql")).sort()) await db.exec(readFileSync(new URL(f, dossier), "utf8"));
  // Verrou fermé par défaut : aucun compte, quel que soit le chemin.
  await expect(db.query("insert into auth.users values ($1,'z@exemple.fr',now())", [A])).rejects.toThrow(/pas encore ouverts/);
  await db.exec("update prive.ouverture set inscriptions = true");
  await db.query("insert into auth.users values ($1,'a@exemple.fr',now()),($2,'b@exemple.be',now()),($3,'l@exemple.fr',now())", [A, B, L]);
  orgA = (await comme<{ id: string }>(A, "select creer_organisation('Agence A','FR') id"))[0]!.id;
  orgB = (await comme<{ id: string }>(B, "select creer_organisation('Bureau B','be','nl') id"))[0]!.id;
  const cand = async (u: string, o: string, prenom: string, pays: string, sub: string, lat: number, lon: number) =>
    (await comme<{ id: string }>(u, "insert into candidats (organisation_id,prenom,pays,subdivision,latitude,longitude) values ($1,$2,$3,$4,$5,$6) returning id", [o, prenom, pays, sub, lat, lon]))[0]!.id;
  candA = await cand(A, orgA, "Léa", "FR", "64", 43.33, -1.03);
  await cand(A, orgA, "Iker", "ES", "PV", 43.26, -2.93);
  await cand(A, orgA, "Zoé", "CA", "QC", 45.51, -73.55);
  candB = await cand(B, orgB, "Lotte", "BE", "BRU", 50.85, 4.35);
  for (const [u, o, c] of [[A, orgA, candA], [B, orgB, candB]] as const) {
    await comme(u, "insert into profils (candidat_id,organisation_id,fiche) values ($1,$2,'{\"poste\":\"Cariste\"}')", [c, o]);
    await db.query("insert into candidats_prives (candidat_id,organisation_id,nom) values ($1,$2,'SECRET')", [c, o]);
    await db.query("insert into cv_sources (organisation_id,candidat_id,format,texte_brut) values ($1,$2,'pdf','SECRET')", [o, c]);
    await comme(u, "insert into demandes (organisation_id,texte) values ($1,'Cariste urgent')", [o]);
    await comme(u, "insert into glossaire (organisation_id,terme,equivalent) values ($1,'cariste','fenwick')", [o]);
    await comme(u, "insert into evenements (organisation_id,candidat_id,type) values ($1,$2,'profil_garde')", [o, c]);
    await comme(u, "insert into invitations (organisation_id,email,role) values ($1,'l@exemple.fr','lecture')", [o]);
    await db.query("insert into modeles_tri (organisation_id,poids,exactitude,decisions) values ($1,'{}',0.8,30)", [o]);
    await db.query("insert into liens_fiches (organisation_id,candidat_id,empreinte,expire_le) values ($1,$2,$3,now()+interval '1 day')", [o, c, "x" + o]);
  }
}, 60000);

describe("cloisonnement entre sociétés", () => {
  it("couvre toutes les tables : RLS partout", async () => {
    const r = await db.query("select relname from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity");
    expect(r.rows).toEqual([]);
  });
  it.each(["membres", "invitations", "abonnements", "candidats", "profils", "demandes", "evenements", "glossaire", "modeles_tri", "liens_fiches"])("%s : A ne voit que A", async (t) => {
    const r = await comme<{ organisation_id: string }>(A, `select organisation_id from ${t}`);
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((x) => x.organisation_id === orgA)).toBe(true);
  });
  it("A ne voit pas la société B", async () => expect(await comme(A, "select id from organisations")).toEqual([{ id: orgA }]));
  it("A ne modifie ni ne supprime rien chez B", async () => {
    expect(await comme(A, "update candidats set prenom='Pirate' where id=$1 returning id", [candB])).toEqual([]);
    expect(await comme(A, "delete from candidats where id=$1 returning id", [candB])).toEqual([]);
    expect(await comme(A, "delete from organisations where id=$1 returning id", [orgB])).toEqual([]);
  });
  it("A n'écrit pas chez B, ni en rattachant une ligne à un candidat de B", async () => {
    await expect(comme(A, "insert into candidats (organisation_id,prenom) values ($1,'Max')", [orgB])).rejects.toThrow(/row-level security/);
    await expect(comme(A, "insert into evenements (organisation_id,candidat_id,type) values ($1,$2,'profil_garde')", [orgA, candB])).rejects.toThrow(/foreign key/);
    await expect(comme(A, "update candidats set organisation_id=$1 where id=$2", [orgB, candA])).rejects.toThrow();
  });
  it("l'identité et le CV complet sont invisibles depuis le navigateur, même pour l'administrateur", async () => {
    for (const t of ["candidats_prives", "cv_sources"]) await expect(comme(A, `select * from ${t}`)).rejects.toThrow(/permission denied/);
  });
  it("un visiteur sans compte n'a accès à aucune table", async () => {
    const t = await db.query<{ relname: string }>("select relname from pg_class where relnamespace='public'::regnamespace and relkind='r'");
    for (const { relname } of t.rows) await expect(comme(null, `select * from ${relname}`)).rejects.toThrow(/permission denied/);
    await expect(comme(null, "select creer_organisation('X société','FR')")).rejects.toThrow(/permission denied/);
  });
  it("fichiers : dépôt dans son dossier seulement, pas de lecture", async () => {
    await comme(A, "insert into storage.objects (bucket_id,name) values ('cv',$1)", [`${orgA}/cv.pdf`]);
    for (const n of [`${orgB}/cv.pdf`, "cv.pdf", "../x/cv.pdf"]) await expect(comme(A, "insert into storage.objects (bucket_id,name) values ('cv',$1)", [n])).rejects.toThrow(/row-level security/);
    expect(await comme(A, "select * from storage.objects")).toEqual([]);
  });
});

describe("comptes et rôles", () => {
  it("personne ne peut ouvrir les inscriptions depuis le navigateur", async () => {
    for (const u of [A, null]) await expect(comme(u, "update prive.ouverture set inscriptions = true")).rejects.toThrow(/permission denied/);
  });
  it("invitation : seulement pour l'adresse invitée, une seule fois", async () => {
    const [inv] = await comme<{ id: string }>(A, "select id from invitations");
    await expect(comme(B, "select accepter_invitation($1)", [inv!.id])).rejects.toThrow(/introuvable/);
    await comme(L, "select accepter_invitation($1)", [inv!.id]);
    await expect(comme(L, "select accepter_invitation($1)", [inv!.id])).rejects.toThrow(/introuvable/);
  });
  it("le rôle lecture lit, mais n'écrit pas et ne se promeut pas", async () => {
    expect((await comme(L, "select id from candidats")).length).toBe(3);
    await expect(comme(L, "insert into candidats (organisation_id,prenom) values ($1,'Max')", [orgA])).rejects.toThrow(/row-level security/);
    expect(await comme(L, "update membres set role='administrateur' where utilisateur_id=$1 returning role", [L])).toEqual([]);
    await expect(comme(L, "select creer_lien_fiche($1)", [candA])).rejects.toThrow(/introuvable/);
    await expect(comme(L, "insert into membres values ($1,$2,'administrateur')", [orgB, L])).rejects.toThrow(/permission denied/);
  });
  it("une société garde un administrateur", async () => {
    await expect(comme(A, "delete from membres where utilisateur_id=$1", [A])).rejects.toThrow(/autre administrateur/);
    await expect(comme(A, "update membres set role='lecture' where utilisateur_id=$1", [A])).rejects.toThrow(/autre administrateur/);
  });
  it("personne ne change son abonnement depuis le navigateur", async () => {
    await expect(comme(A, "update abonnements set formule='reseau'")).rejects.toThrow(/permission denied/);
  });
  it("langue et devise suivent le pays", async () => expect(await comme(B, "select pays, langue, devise from organisations")).toEqual([{ pays: "BE", langue: "nl", devise: "EUR" }]));
});

describe("liens privés", () => {
  it("fiche vérifiée obligatoire ; prénom et fiche seulement ; révocable ; périmé = rien", async () => {
    await expect(comme(A, "select creer_lien_fiche($1)", [candA])).rejects.toThrow(/pas encore vérifiée/);
    await comme(A, "update profils set verifie_le='2020-01-01', verifie_par=$2 where candidat_id=$1", [candA, B]);
    expect(await comme(A, "select verifie_par, verifie_le > now() - interval '1 minute' recent from profils")).toEqual([{ verifie_par: A, recent: true }]);
    const jeton = (await comme<{ j: string }>(A, "select creer_lien_fiche($1) j", [candA]))[0]!.j;
    expect(jeton).toMatch(/^[0-9a-f]{64}$/);
    const ouvrir = async (j: string) => (await comme<{ v: unknown }>(null, "select ouvrir_lien_fiche($1) v", [j]))[0]!.v;
    expect(await ouvrir(jeton)).toEqual({ prenom: "Léa", fiche: { poste: "Cariste" } });
    expect(await ouvrir("faux")).toBeNull();
    await db.query("update liens_fiches set expire_le = now() - interval '1 second' where empreinte not like 'x%'");
    expect(await ouvrir(jeton)).toBeNull();
    await db.query("update liens_fiches set expire_le = now() + interval '1 day'");
    await comme(A, "update liens_fiches set revoque_le = now()");
    expect(await ouvrir(jeton)).toBeNull();
    await comme(A, "update liens_fiches set revoque_le = null");
    await comme(A, "update profils set fiche='{\"poste\":\"Soudeur\"}'");
    expect(await ouvrir(jeton)).toBeNull(); // fiche modifiée : à revérifier
  });
});

describe("zones du monde", () => {
  const zone = async (u: string, o: string, ...p: unknown[]) =>
    (await comme<{ prenom: string }>(u, "select c.prenom from candidats_dans_zone($1,$2,$3,$4,$5) z join candidats c on c.id=z.candidat_id", [o, ...p])).map((x) => x.prenom);
  it("rayon, pays, subdivision, sans zone", async () => {
    expect(await zone(A, orgA, 43.33, -1.03, 20, null)).toEqual(["Léa"]);
    expect(await zone(A, orgA, 45.5, -73.6, 20, null)).toEqual(["Zoé"]);
    expect(await zone(A, orgA, null, null, null, ["ES", "CA-QC"])).toHaveLength(2);
    expect(await zone(A, orgA, null, null, null, ["FR-17"])).toEqual([]);
    expect(await zone(A, orgA, 43.33, -1.03, null, null)).toEqual(["Léa", "Iker", "Zoé"]);
  });
  it("jamais les candidats d'une autre société", async () => expect(await zone(A, orgB, 50.85, 4.35, 50, null)).toEqual([]));
  it("fonctionne de part et d'autre de la ligne de changement de date", async () => {
    const r = await db.query<{ d: number }>("select distance_km(-16.8, 179.9, -16.8, -179.9) d");
    expect(r.rows[0]!.d).toBeLessThan(25);
  });
  it("tous les pays sont là, aucun n'est déclaré ouvert sans vérification", async () => {
    const r = await db.query<{ n: number; o: number }>("select count(*)::int n, count(*) filter (where ouvert)::int o from pays");
    expect(r.rows[0]!.n).toBeGreaterThan(240);
    expect(r.rows[0]!.o).toBe(0);
  });
});

it("effacement : supprimer un candidat efface son identité, son CV, sa fiche et ses liens ; supprimer la société efface tout", async () => {
  await comme(B, "delete from candidats where id=$1", [candB]);
  for (const t of ["candidats_prives", "cv_sources", "profils", "liens_fiches", "evenements"])
    expect((await db.query(`select 1 from ${t} where candidat_id=$1`, [candB])).rows).toEqual([]);
  await comme(B, "delete from organisations where id=$1", [orgB]);
  expect((await db.query("select 1 from membres where organisation_id=$1", [orgB])).rows).toEqual([]);
});
