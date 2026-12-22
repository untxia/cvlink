/**
 * Lecture d'une demande de recruteur, par règles : métiers, habilitations, permis,
 * expérience minimale, date de début. Les champs saisis dans l'interface priment
 * sur ce que l'agent devine du texte libre.
 */
import { lireDisponibilite } from "./extraction.js";
import { detecterLangue, francisser } from "./langues.js";
import { habilitationsDansTexte, metierParId, metiersDansTexte, permisDansTexte } from "./referentiel.js";
import { mots, norm } from "./texte.js";

export interface Demande {
  texte: string;
  /** Identifiants des métiers demandés, du plus important au moins important. */
  metiers: string[];
  /** Habilitations exigées (identifiants, voir referentiel.ts). */
  habilitations: string[];
  /** Permis exigés (catégories en majuscules). */
  permis: string[];
  /** Années d'expérience minimales dans le métier ; 0 si non précisé ou « débutant accepté ». */
  experienceMin: number;
  /** Début de la mission : immédiat, une date (AAAA-MM-JJ) ou inconnu. */
  debut: { type: "immediate" | "date" | "inconnu"; date?: string };
  /** Mots utiles du texte, pour la recherche par mots exacts. */
  motsCles: string[];
  /** Termes que l'agent n'a reliés à aucun métier connu (à proposer au glossaire). */
  termesInconnus: string[];
}

const RE_DEBUT_IMMEDIAT = /des que possible|asap|immediat|urgent|demain|des aujourd|cette semaine|tout de suite|des maintenant/;

export function lireDemande(
  texte: string,
  options: { glossaire?: ReadonlyMap<string, string>; aujourdHui?: Date } = {},
): Demande {
  const original = String(texte ?? "");
  const t = francisser(original, detecterLangue(original));
  const n = norm(t);
  const glossaire = options.glossaire ?? new Map<string, string>();
  const aujourdHui = options.aujourdHui ?? new Date();

  const metiers = metiersDansTexte(t, glossaire).map((m) => m.id);
  const habilitations = habilitationsDansTexte(t).map((h) => h.id);
  const permis = permisDansTexte(t).map((p) => p.categorie);

  let experienceMin = 0;
  const xp = n.match(/(\d{1,2})\s*(?:ans?|annees?)\s*(?:d'?\s*)?(?:experience|exp\b|minimum|mini)/) ?? n.match(/experience\s*(?:de|d'au moins|minimum|mini)?\s*:?\s*(\d{1,2})\s*ans?/);
  if (xp) experienceMin = parseInt(xp[1] ?? "0", 10);
  else if (/experience (exigee|requise|indispensable|significative)|experimente/.test(n)) experienceMin = 1;
  if (/debutant (accepte|bienvenu)|debutants? acceptes?|sans experience/.test(n)) experienceMin = 0;

  let debut: Demande["debut"] = { type: "inconnu" };
  if (RE_DEBUT_IMMEDIAT.test(n)) debut = { type: "immediate" };
  else {
    const d = lireDisponibilite(n.replace(/(debut|demarrage|a partir|pour le|des le)/g, "disponible $1"), aujourdHui);
    if (d.type === "date" && d.date) debut = { type: "date", date: d.date };
    else if (d.type === "immediate") debut = { type: "immediate" };
    else if (/\blundi\b|\bmardi\b|\bmercredi\b|\bjeudi\b|\bvendredi\b|semaine prochaine/.test(n)) debut = { type: "immediate" };
  }

  // Mots qui ne sont ni des métiers connus, ni des mots de structure : candidats au glossaire
  const connus = new Set<string>();
  for (const id of metiers) for (const terme of metierParId(id)?.termes ?? []) for (const w of mots(terme)) connus.add(w);
  const motsCles = mots(t).filter((w) => !/^\d+$/.test(w));
  const termesInconnus = metiers.length ? [] : [...new Set(motsCles.filter((w) => !connus.has(w) && w.length > 3))].slice(0, 5);

  return { texte: original, metiers, habilitations, permis, experienceMin, debut, motsCles, termesInconnus };
}
