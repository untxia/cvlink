/**
 * Fonction `api` de CVlink : import de CV, lecture des scans, réception des mails, recherche, nettoyage.
 * Les accès (base, fichiers, comptes) passent par `Services`, ce qui permet de tout tester sans Internet.
 */
import { lireDemande, glossaireVersCarte, rechercher, type CandidatAgent, type Equivalence } from "../agent/index.js";
import { codesReception, LIMITES_MAIL, lireBrevo, lireMailBrut, typeCandidature, type TypeCandidature } from "../cv/mail.js";
import { empreinte, preparerImport, typeFichier } from "../cv/importer.js";
import { CvRejete, detectFormat, LIMITS } from "../cv/receive.js";

export type Role = "administrateur" | "recruteur" | "lecture";
export interface Commune { latitude: number; longitude: number; departement: string }
export interface Zone { lat: number | null; lon: number | null; rayon: number | null; zones: string[] | null }

export interface Services {
  utilisateur(jeton: string): Promise<string | null>;
  role(organisation: string, utilisateur: string): Promise<Role | null>;
  glossaire(organisation: string): Promise<Equivalence[]>;
  enregistrer(organisation: string, cv: Record<string, unknown>): Promise<{ statut: string; candidat_id?: string | null }>;
  deposer(chemin: string, octets: Uint8Array, mime: string): Promise<void>;
  retirer(chemins: string[]): Promise<void>;
  telecharger(chemin: string): Promise<Uint8Array>;
  /** Scan en attente, de cette société uniquement. */
  scan(organisation: string, id: string): Promise<{ chemin: string; source: string; type: TypeCandidature } | null>;
  /** Société dont la réception est ACTIVE pour ce code. */
  societeDuCode(code: string): Promise<string | null>;
  noterMail(organisation: string): Promise<void>;
  pieceBrevo(jeton: string): Promise<Uint8Array | null>;
  commune(codePostal: string): Promise<Commune | null>;
  /** Exécuté avec les droits de l'utilisateur : la base refuse les autres sociétés. */
  dansZone(jeton: string, organisation: string, zone: Zone): Promise<{ id: string; km: number | null }[]>;
  noterDemande(jeton: string, organisation: string, texte: string, lieu: string, zone: Zone): Promise<void>;
  profils(organisation: string, ids: string[]): Promise<CandidatAgent[]>;
  secretValide(secret: string): Promise<boolean>;
  /** Chemins des fichiers de candidats supprimés ; `oublier` les retire de la liste une fois effacés. */
  aSupprimer(): Promise<string[]>;
  oublier(chemins: string[]): Promise<void>;
  /** Domaine qui reçoit les mails, ou null tant qu'il n'est pas branché. */
  domaineReception: string | null;
}

const ENTETES = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type, apikey, x-client-info",
  "access-control-allow-methods": "POST, OPTIONS",
  "cache-control": "no-store",
};
const json = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status, headers: { ...ENTETES, "content-type": "application/json; charset=utf-8" } });
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

class Refus extends Error { constructor(readonly status: number, message: string) { super(message); } }

export interface ResultatImport { statut: "enregistre" | "mis_a_jour" | "doublon" | "ocr_requis" | "pas_un_cv" | "refuse"; candidat?: string; aRelire?: boolean; message?: string }

/** Lit un fichier et l'enregistre. Un fichier illisible donne un message, jamais une fiche inventée. */
export async function importerFichier(
  s: Services, organisation: string, octets: Uint8Array,
  o: { source: "dossier" | "mail"; type?: TypeCandidature; texteOcr?: string; glossaire?: readonly Equivalence[]; cheminExistant?: string },
): Promise<ResultatImport> {
  const hash = await empreinte(octets);
  const commun = { empreinte: hash, source: o.source, type_candidature: o.type ?? "inconnue" };
  let chemin = o.cheminExistant ?? "";
  const deposer = async (format: string) => {
    if (chemin) return;
    const [ext, mime] = typeFichier(format, octets);
    const c = `${organisation}/${crypto.randomUUID()}.${ext}`;
    await s.deposer(c, octets, mime);
    chemin = c;
  };
  const annuler = async () => { if (chemin && !o.cheminExistant) await s.retirer([chemin]); };

  try {
    const cv = await preparerImport(octets, {
      ...(o.texteOcr !== undefined ? { texteOcr: o.texteOcr } : {}), ...(o.glossaire ? { glossaire: o.glossaire } : {}), exigerCv: o.source === "mail" && o.texteOcr === undefined,
    });
    if (!cv) return { statut: "pas_un_cv" };
    const lieu = cv.codePostal ? await s.commune(cv.codePostal).catch(() => null) : null;
    await deposer(cv.format);
    const r = await s.enregistrer(organisation, {
      ...commun, statut: "enregistre", chemin, format: cv.format, texte: cv.texte, confiance: cv.confiance, prenom: cv.prenom, langue: cv.langue,
      prive: cv.prive, fiche: cv.fiche, agent: cv.agent, disponible_le: cv.disponible_le, a_relire: cv.aRelire,
      ...(lieu ? { pays: "FR", subdivision: lieu.departement, latitude: arrondi(lieu.latitude), longitude: arrondi(lieu.longitude) } : {}),
    });
    if (r.statut === "doublon") { await annuler(); return { statut: "doublon" }; }
    return { statut: r.statut as "enregistre" | "mis_a_jour", ...(r.candidat_id ? { candidat: r.candidat_id } : {}), aRelire: cv.aRelire };
  } catch (e) {
    if (e instanceof CvRejete) {
      // Un scan reçu par mail attend qu'un recruteur ouvre la page, qui lira le texte.
      if (e.code === "ocr_requis" && o.source === "mail") {
        await deposer(detectFormat(octets) === "pdf" ? "pdf" : "image");
        const r = await s.enregistrer(organisation, { ...commun, statut: "ocr_requis", chemin });
        if (r.statut === "doublon") { await annuler(); return { statut: "doublon" }; }
        return { statut: "ocr_requis" };
      }
      return { statut: e.code === "ocr_requis" ? "ocr_requis" : "refuse", message: e.message };
    }
    await annuler().catch(() => undefined);
    throw e;
  }
}
const arrondi = (n: number) => Math.round(n * 100) / 100;

async function recevoirMails(s: Services, req: Request): Promise<Response> {
  if (Number(req.headers.get("content-length") ?? 0) > LIMITES_MAIL.maxOctets) throw new Refus(413, "Message trop gros.");
  const octets = new Uint8Array(await req.arrayBuffer());
  if (octets.length > LIMITES_MAIL.maxOctets) throw new Refus(413, "Message trop gros.");
  const messages: { objet: string; corps: string; destinataires: string[]; pieces: () => Promise<Uint8Array[]> }[] = [];
  if ((req.headers.get("content-type") ?? "").includes("application/json")) {
    let corps: unknown;
    try { corps = JSON.parse(new TextDecoder().decode(octets)); } catch { throw new Refus(400, "Message illisible."); }
    for (const m of lireBrevo(corps)) messages.push({ ...m, pieces: async () => {
      const lues: Uint8Array[] = [];
      for (const p of m.pieces) if (p.taille <= LIMITS.maxBytes) { const d = await s.pieceBrevo(p.jeton); if (d) lues.push(d); }
      return lues;
    } });
  } else {
    const m = await lireMailBrut(octets).catch(() => { throw new Refus(400, "Message illisible."); });
    // Serveur de messagerie : l'adresse d'enveloppe est donnée dans l'adresse web.
    const enveloppe = new URL(req.url).searchParams.get("destinataire");
    messages.push({ ...m, destinataires: enveloppe ? [enveloppe] : m.destinataires, pieces: async () => m.pieces.map((p) => p.octets) });
  }

  let recus = 0;
  for (const m of messages) {
    for (const code of codesReception(m.destinataires)) {
      const organisation = await s.societeDuCode(code);
      if (!organisation) continue;
      const glossaire = await s.glossaire(organisation);
      for (const octetsPiece of await m.pieces()) {
        const r = await importerFichier(s, organisation, octetsPiece, { source: "mail", type: typeCandidature(m.objet, m.corps), glossaire });
        if (r.statut !== "refuse" && r.statut !== "pas_un_cv") recus++;
      }
      await s.noterMail(organisation);
    }
  }
  // Même réponse que le code existe ou non : on ne révèle pas quelles adresses sont valides.
  void recus;
  return json({ ok: true });
}

function lireZone(c: Record<string, unknown>): Zone {
  const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : null);
  const zones = Array.isArray(c.zones) ? c.zones.filter((z): z is string => typeof z === "string" && /^[A-Z]{2}(?:-[A-Z0-9]{1,8})?$/.test(z)).slice(0, 120) : [];
  const z: Zone = { lat: n(c.lat), lon: n(c.lon), rayon: n(c.rayon), zones: zones.length ? zones : null };
  if (z.rayon !== null && (z.lat === null || z.lon === null || !Number.isInteger(z.rayon) || z.rayon < 1 || z.rayon > 1000)) throw new Refus(400, "Choisissez un lieu pour utiliser un rayon.");
  if (z.rayon !== null && z.zones) throw new Refus(400, "Choisissez un rayon ou des départements, pas les deux.");
  return z;
}

export async function traiter(req: Request, s: Services): Promise<Response> {
  try {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: ENTETES });
    if (req.method !== "POST") throw new Refus(405, "Méthode non prise en charge.");
    const action = new URL(req.url).pathname.split("/").filter(Boolean).pop() ?? "";

    if (action === "mail") return await recevoirMails(s, req);
    if (action === "nettoyer") {
      if (!(await s.secretValide(req.headers.get("x-cvlink-tache") ?? ""))) throw new Refus(401, "Non autorisé.");
      return json({ supprimes: await nettoyer(s) });
    }

    // Tout le reste demande un compte membre de la société.
    const jeton = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const moi = jeton ? await s.utilisateur(jeton) : null;
    if (!moi) throw new Refus(401, "Connectez-vous.");
    const type = req.headers.get("content-type") ?? "";
    if (Number(req.headers.get("content-length") ?? 0) > LIMITS.maxBytes + 1024 * 1024) throw new Refus(413, "Fichier trop gros (10 Mo au plus).");
    const formulaire = type.includes("multipart/form-data") ? await req.formData() : null;
    let corps: Record<string, unknown> = {};
    if (!formulaire) { try { corps = (await req.json()) as Record<string, unknown>; } catch { throw new Refus(400, "Demande illisible."); } }
    const organisation = String(formulaire?.get("organisation") ?? corps?.organisation ?? "");
    if (!UUID.test(organisation)) throw new Refus(400, "Société manquante.");
    const role = await s.role(organisation, moi);
    if (!role) throw new Refus(403, "Vous n'êtes pas membre de cette société.");
    const ecrit = role === "administrateur" || role === "recruteur";

    if (action === "importer") {
      if (!ecrit) throw new Refus(403, "Votre compte est en lecture seule.");
      const f = formulaire?.get("fichier");
      if (!f || typeof f === "string") throw new Refus(400, "Fichier manquant.");
      const octets = new Uint8Array(await f.arrayBuffer());
      const ocr = formulaire!.get("texte_ocr");
      const glossaire = await s.glossaire(organisation);
      // Un mail enregistré (.eml) : on en sort les CV.
      if (/\.eml$/i.test(f.name)) {
        const m = await lireMailBrut(octets);
        if (!m.pieces.length) return json({ resultats: [{ statut: "refuse", message: "Aucun CV en pièce jointe dans ce mail." }] });
        const resultats: ResultatImport[] = [];
        for (const p of m.pieces) resultats.push(await importerFichier(s, organisation, p.octets, { source: "mail", type: typeCandidature(m.objet, m.corps), glossaire }));
        return json({ resultats });
      }
      return json({ resultats: [await importerFichier(s, organisation, octets, { source: "dossier", glossaire, ...(typeof ocr === "string" ? { texteOcr: ocr } : {}) })] });
    }

    if (action === "scan" || action === "scan-lu") {
      if (!ecrit) throw new Refus(403, "Votre compte est en lecture seule.");
      const id = String(corps.id ?? "");
      const scan = UUID.test(id) ? await s.scan(organisation, id) : null;
      if (!scan) throw new Refus(404, "Scan introuvable ou déjà lu.");
      const octets = await s.telecharger(scan.chemin);
      if (action === "scan") return new Response(octets.slice().buffer, { headers: { ...ENTETES, "content-type": "application/octet-stream", "x-content-type-options": "nosniff" } });
      return json({ resultats: [await importerFichier(s, organisation, octets, { source: "mail", type: scan.type, texteOcr: String(corps.texte ?? ""), glossaire: await s.glossaire(organisation), cheminExistant: scan.chemin })] });
    }

    if (action === "rechercher") {
      if (!ecrit) throw new Refus(403, "Votre compte est en lecture seule.");
      const texte = String(corps.texte ?? "").trim();
      if (texte.length < 8 || texte.length > 5000) throw new Refus(400, "Décrivez le besoin en une phrase (8 caractères au moins).");
      const zone = lireZone(corps);
      const retenus = await s.dansZone(jeton, organisation, zone);
      const km = new Map(retenus.map((r) => [r.id, r.km]));
      const [glossaire, profils] = await Promise.all([s.glossaire(organisation), s.profils(organisation, retenus.map((r) => r.id))]);
      // L'agent ne reçoit ni lieu ni distance.
      const r = rechercher(lireDemande(texte, { glossaire: glossaireVersCarte(glossaire) }), profils, { glossaire });
      await s.noterDemande(jeton, organisation, texte, String(corps.lieu ?? "").slice(0, 120), zone);
      return json({
        examines: r.examines, remarque: r.remarque,
        propositions: r.propositions.map((p) => ({ id: p.id, prenom: p.prenom, adequation: p.adequation, raison: p.raison, criteres: p.criteres, caracteristiques: p.caracteristiques, km: km.get(p.id) ?? null })),
      });
    }

    if (action === "reception") return json({ domaine: s.domaineReception });
    if (action === "effacer-fichiers") return json({ supprimes: await nettoyer(s) });
    throw new Refus(404, "Action inconnue.");
  } catch (e) {
    if (e instanceof Refus) return json({ erreur: e.message }, e.status);
    const message = e instanceof Error ? e.message : "";
    // Messages écrits pour l'utilisateur par la base ; tout le reste demeure dans le journal du serveur.
    if (/^Limite de |^Rayon supérieur/.test(message)) return json({ erreur: message }, 400);
    console.error("api", e instanceof Error ? e.name : "erreur", message.slice(0, 200));
    return json({ erreur: "Un problème est survenu. Réessayez dans un instant." }, 500);
  }
}

async function nettoyer(s: Services): Promise<number> {
  const chemins = await s.aSupprimer();
  if (!chemins.length) return 0;
  await s.retirer(chemins);
  await s.oublier(chemins);
  return chemins.length;
}
