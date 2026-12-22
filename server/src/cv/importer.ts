/**
 * D'un fichier à un enregistrement prêt pour la base : lecture, fiche anonyme, identité à part, empreinte.
 * Aucune écriture ici : la base s'en charge en une seule opération (fonction SQL `enregistrer_cv`).
 */
import { lireCv, preparerFiche, type Equivalence, type ProfilAgent } from "../agent/index.js";
import { firstNameOnly, sanitizeCvText } from "../sanitize.js";
import { extractCv } from "./extract.js";
import { ressembleACv } from "./mail.js";
import { CvRejete } from "./receive.js";

export const EXTENSIONS = { pdf: ["pdf", "application/pdf"], docx: ["docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"], odt: ["odt", "application/vnd.oasis.opendocument.text"], html: ["html", "text/html"], texte: ["txt", "text/plain"], jpeg: ["jpg", "image/jpeg"], png: ["png", "image/png"] } as const;

export function typeFichier(format: string, octets: Uint8Array): readonly [string, string] {
  if (format === "image") return octets[0] === 0xff ? EXTENSIONS.jpeg : EXTENSIONS.png;
  return EXTENSIONS[format as keyof typeof EXTENSIONS] ?? EXTENSIONS.texte;
}

export async function empreinte(octets: Uint8Array): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", octets.slice().buffer);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export interface CvPrepare {
  format: string;
  texte: string;
  confiance: number;
  prenom: string;
  langue: string;
  codePostal: string;
  prive: { nom: string; email: string; telephone: string };
  fiche: Record<string, unknown> & { alerte: string | null };
  /** Lecture complète pour la recherche : reste sur le serveur. */
  agent: Record<string, unknown>;
  disponible_le: string | null;
  /** Vrai : à relire un par un. Faux : peut être validé en lot. */
  aRelire: boolean;
}

/** Renvoie null si un document reçu par mail n'est pas un CV (facture, plaquette…) : il n'est pas gardé. */
export async function preparerImport(
  octets: Uint8Array,
  options: { texteOcr?: string; glossaire?: readonly Equivalence[]; exigerCv?: boolean; aujourdHui?: Date } = {},
): Promise<CvPrepare | null> {
  const lu = await extractCv(octets, options.texteOcr === undefined ? {} : { texteOcr: options.texteOcr });
  if (lu.scan && options.texteOcr === undefined) throw new CvRejete("ocr_requis", "Scan ou photo : le texte doit être lu dans la page CVlink.");
  if (options.exigerCv && !ressembleACv(lu.text)) return null;

  const base = { ...(options.glossaire ? { glossaire: options.glossaire } : {}), ...(options.aujourdHui ? { aujourdHui: options.aujourdHui } : {}) };
  const prep = preparerFiche(lu.text, base);
  const profil = prep.ok ? prep.profil : lireCv(lu.text, options.aujourdHui ? { aujourdHui: options.aujourdHui } : {});
  const alertes = [...lu.alertes];
  let fiche: CvPrepare["fiche"];
  let aRelire = lu.aVerifier;
  if (prep.ok) {
    fiche = { ...prep.fiche };
    if (prep.fiche.alerte) alertes.push(prep.fiche.alerte);
    if (!profil.prenomSur || profil.langue !== "fr" || profil.confiance < 0.6) aRelire = true;
  } else {
    aRelire = true;
    alertes.push(prep.raison);
    fiche = { prenom: "Candidat", poste: "À préciser", annees_experience: 0, dispo: "À confirmer", competences: [], points_forts: "", experiences: [], alerte: null };
  }
  const prenom = firstNameOnly(String(profil.prenom || "")).match(/^\p{L}[\p{L}'’-]{0,39}$/u)?.[0] ?? "Candidat";
  fiche.prenom = prenom;
  fiche.alerte = alertes.length ? alertes.join(" ").slice(0, 600) : null;
  // Prénom et nom n'ont rien à faire dans la recherche : le profil gardé pour l'agent est sans identité.
  const { nom, contact, ...reste } = profil;
  return {
    format: lu.format, texte: lu.text, confiance: Math.min(lu.confiance, profil.confiance), prenom, langue: profil.langue,
    codePostal: /^\d{5}$/.test(contact.codePostal) ? contact.codePostal : "",
    prive: { nom, email: contact.email.toLowerCase(), telephone: contact.telephone },
    fiche, agent: { ...sansNom({ ...reste, texte: sanitizeCvText(reste.texte).text, metiers: preuvesSansEmployeur(profil) }, nom), prenom, prenomSur: true, nom: "", contact: { email: "", telephone: "", codePostal: "", ville: "" } },
    disponible_le: profil.disponibilite.type === "date" ? profil.disponibilite.date ?? null : null, aRelire,
  };
}

/** Efface le nom de famille de tous les textes gardés pour la recherche. */
function sansNom<T>(valeur: T, nom: string): T {
  const mots = nom.split(/[\s-]+/).filter((m) => m.length > 1).map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!mots.length) return valeur;
  const re = new RegExp(`(?<![\\p{L}])(?:${mots.join("|")})(?![\\p{L}])`, "giu");
  const v = (x: unknown): unknown => typeof x === "string" ? x.replace(re, "").replace(/ {2,}/g, " ") : Array.isArray(x) ? x.map(v)
    : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, v(y)])) : x;
  return v(valeur) as T;
}

/** La preuve d'un métier est montrée au recruteur : dates et métier, jamais l'employeur. */
function preuvesSansEmployeur(profil: ProfilAgent): ProfilAgent["metiers"] {
  return profil.metiers.map((m) => {
    const e = profil.experiences.find((x) => x.metier === m.id);
    return { ...m, preuve: e ? `${e.debut} – ${e.fin} : ${m.libelle}` : m.libelle };
  });
}
