/** Branche la fonction `api` sur Supabase (Edge Function, Deno). Aucune clé n'est écrite ici : elles viennent de l'hébergeur. */
import { createClient } from "@supabase/supabase-js";
import type { CandidatAgent } from "../agent/index.js";
import { LIMITS } from "../cv/receive.js";
import { traiter, type Services } from "./routeur.js";

declare const Deno: { env: { get(n: string): string | undefined }; serve(f: (r: Request) => Promise<Response>): void };

const URL_BASE = Deno.env.get("SUPABASE_URL")!;
const OPTIONS = { auth: { persistSession: false, autoRefreshToken: false } };
const db = createClient(URL_BASE, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, OPTIONS);
const enTantQue = (jeton: string) => createClient(URL_BASE, Deno.env.get("SUPABASE_ANON_KEY")!, { ...OPTIONS, global: { headers: { Authorization: `Bearer ${jeton}` } } });

function ok<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

const services: Services = {
  async utilisateur(jeton) { const { data, error } = await db.auth.getUser(jeton); return error ? null : data.user?.id ?? null; },
  async role(o, u) { return ok(await db.from("membres").select("role").eq("organisation_id", o).eq("utilisateur_id", u).maybeSingle())?.role ?? null; },
  async glossaire(o) { return (ok(await db.from("glossaire").select("terme, equivalent").eq("organisation_id", o).not("valide_le", "is", null).limit(1000)) ?? []).map((g) => ({ a: g.terme, b: g.equivalent })); },
  async enregistrer(o, cv) { return ok(await db.rpc("enregistrer_cv", { p_organisation: o, p: cv })); },
  async deposer(chemin, octets, mime) { ok(await db.storage.from("cv").upload(chemin, octets, { contentType: mime })); },
  async retirer(chemins) { ok(await db.storage.from("cv").remove(chemins)); },
  async telecharger(chemin) { const b = ok(await db.storage.from("cv").download(chemin)); return new Uint8Array(await b!.arrayBuffer()); },
  async scan(o, id) {
    const r = ok(await db.from("imports").select("chemin_fichier, source, type_candidature").eq("organisation_id", o).eq("id", id).eq("statut", "ocr_requis").maybeSingle());
    return r?.chemin_fichier ? { chemin: r.chemin_fichier, source: r.source, type: r.type_candidature } : null;
  },
  async societeDuCode(code) { return ok(await db.from("receptions").select("organisation_id").eq("code", code).eq("active", true).maybeSingle())?.organisation_id ?? null; },
  async noterMail(o) { ok(await db.from("receptions").update({ dernier_mail_le: new Date().toISOString() }).eq("organisation_id", o)); },
  async pieceBrevo(jeton) {
    const cle = Deno.env.get("BREVO_API_KEY");
    if (!cle) throw new Error("BREVO_API_KEY absente");
    const r = await fetch(`https://api.brevo.com/v3/inbound/attachments/${encodeURIComponent(jeton)}`, { headers: { "api-key": cle }, signal: AbortSignal.timeout(20000) });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`Brevo ${r.status}`);
    const d = new Uint8Array(await r.arrayBuffer());
    return d.length > LIMITS.maxBytes ? null : d;
  },
  // Service public français : ne reçoit que le code postal, jamais l'adresse ni le nom.
  async commune(cp) {
    const r = await fetch(`https://geo.api.gouv.fr/communes?codePostal=${cp}&fields=centre,codeDepartement,population`, { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return null;
    const l = (await r.json()) as { centre?: { coordinates: [number, number] }; codeDepartement?: string; population?: number }[];
    const c = l.filter((x) => x.centre && x.codeDepartement).sort((a, b) => (b.population ?? 0) - (a.population ?? 0))[0];
    return c ? { latitude: c.centre!.coordinates[1], longitude: c.centre!.coordinates[0], departement: c.codeDepartement! } : null;
  },
  async dansZone(jeton, o, z) {
    const client = enTantQue(jeton), tout: { id: string; km: number | null }[] = [];
    for (let de = 0; ; de += 1000) {
      const page = ok(await client.rpc("candidats_dans_zone", { p_organisation: o, p_lat: z.lat, p_lon: z.lon, p_rayon_km: z.rayon, p_zones: z.zones }).range(de, de + 999)) as { candidat_id: string; distance_km: number | null }[];
      tout.push(...page.map((x) => ({ id: x.candidat_id, km: x.distance_km === null ? null : Math.round(x.distance_km) })));
      if (page.length < 1000) return tout;
    }
  },
  async noterDemande(jeton, o, texte, lieu, z) {
    ok(await enTantQue(jeton).from("demandes").insert({ organisation_id: o, texte, lieu: lieu || null, latitude: z.lat, longitude: z.lon, rayon_km: z.rayon, zones: z.zones ?? [] }));
  },
  async profils(o, ids) { return ids.length ? (ok(await db.rpc("profils_pour_recherche", { p_organisation: o, p_candidats: ids })) as CandidatAgent[]) : []; },
  async secretValide(secret) { return secret.length > 20 && ok(await db.rpc("secret_taches_valide", { p_secret: secret })) === true; },
  async aSupprimer() { return (ok(await db.from("fichiers_a_supprimer").select("chemin").limit(500)) ?? []).map((x) => x.chemin); },
  async oublier(chemins) { ok(await db.from("fichiers_a_supprimer").delete().in("chemin", chemins)); },
  domaineReception: Deno.env.get("DOMAINE_RECEPTION") ?? null,
};

Deno.serve((req) => traiter(req, services));
