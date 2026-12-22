/**
 * Comparaison de quelques candidats pour un même besoin : pour chacun, ce qui colle, ce qui manque,
 * ce qui reste à vérifier et la question à poser. L'agent ne désigne pas de gagnant : le recruteur choisit.
 * Comme le reste du moteur, il ne voit ni lieu ni distance (ajoutés à côté par la page).
 */
import type { Demande } from "./demande.js";
import { rechercher, type CandidatAgent, type Caracteristiques, type Critere, type Equivalence, type Poids } from "./moteur.js";
import { metierParId } from "./referentiel.js";

export interface AvisAgent {
  id: string;
  /** false : ce parcours ne correspond pas au besoin. */
  correspond: boolean;
  criteres: Critere[];
  /** Questions à poser au candidat, une par point non prouvé. */
  questions: string[];
  /** Pour l'apprentissage ; null si le parcours ne correspond pas. */
  caracteristiques: Caracteristiques | null;
}
export interface Comparaison { comprise: boolean; resume: string[]; avis: AvisAgent[] }

function question(c: Critere, metiers: readonly string[]): string {
  if (/^(CACES|Permis|Habilitation|SST|FIMO|FCO|ADR|HACCP|AIPR|Travail en hauteur|Certificat)/.test(c.critere)) return `${c.critere.replace(/ \(.*\)$/, "")} : l'avez-vous, et est-il à jour ?`;
  if (/^Début rapide/.test(c.critere)) return "Quand pouvez-vous commencer ?";
  if (/^Début le/.test(c.critere)) return `Pouvez-vous commencer ${c.critere.slice(6)} ?`;
  if (/d'expérience$/.test(c.critere)) return "Combien d'années avez-vous fait ce métier ?";
  return metiers.includes(c.critere) ? `Avez-vous déjà travaillé sur ce poste : ${c.critere.toLowerCase()} ?` : `${c.critere} : pouvez-vous préciser ?`;
}
const liste = (l: readonly string[]) => (l.length < 2 ? l[0] ?? "" : `${l.slice(0, -1).join(", ")} et ${l[l.length - 1]}`);
const minuscule = (s: string) => (/^(CACES|SST|FIMO|FCO|ADR|HACCP|AIPR)/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1)).replace(/ \(.*\)$/, "");

export function comparer(
  demande: Demande,
  candidats: readonly CandidatAgent[],
  options: { glossaire?: readonly Equivalence[]; poids?: Poids; aujourdHui?: Date } = {},
): Comparaison {
  const r = rechercher(demande, candidats, { ...options, max: candidats.length });
  const parId = new Map(r.propositions.map((p) => [p.id, p]));
  const metiers = demande.metiers.map((m) => metierParId(m)?.libelle ?? m);
  const avis: AvisAgent[] = candidats.map(({ id }) => {
    const p = parId.get(id);
    if (!p) return { id, correspond: false, criteres: [], questions: [], caracteristiques: null };
    return { id, correspond: true, criteres: p.criteres, questions: p.criteres.filter((c) => c.statut === "a_confirmer").map((c) => question(c, metiers)), caracteristiques: p.caracteristiques };
  });
  if (!demande.metiers.length) return { comprise: false, resume: ["Je n'ai pas reconnu le métier demandé. Précisez-le pour une vraie comparaison."], avis };

  // Deux candidats peuvent porter le même prénom : on ajoute alors leur métier.
  const nom = (c: CandidatAgent) => {
    if (candidats.filter((x) => x.prenom === c.prenom).length < 2) return c.prenom;
    const m = c.profil.metiers[0];
    return m ? `${c.prenom} (${(metierParId(m.id)?.libelle ?? m.libelle).toLowerCase()})` : c.prenom;
  };
  const groupe = (f: (a: AvisAgent) => boolean) => candidats.filter((_, i) => f(avis[i]!)).map(nom);
  const complets = groupe((a) => a.correspond && a.criteres.every((c) => c.statut === "oui"));
  const horsSujet = groupe((a) => !a.correspond);
  const resume: string[] = [];
  if (complets.length) resume.push(`${liste(complets)} ${complets.length > 1 ? "ont" : "a"} tout ce qui est demandé, preuves au CV.`);
  candidats.forEach((c, i) => {
    const a = avis[i]!;
    const non = a.criteres.filter((x) => x.statut === "non").map((x) => minuscule(x.critere));
    const flou = a.criteres.filter((x) => x.statut === "a_confirmer").map((x) => minuscule(x.critere));
    if (non.length) resume.push(`${nom(c)} : non pour ${liste(non)}${flou.length ? `, à vérifier pour ${liste(flou)}` : ""}.`);
    else if (flou.length) resume.push(`${nom(c)} : à vérifier pour ${liste(flou)}.`);
  });
  if (horsSujet.length) resume.push(`${liste(horsSujet)} : parcours sans rapport avec ce besoin.`);
  return { comprise: true, resume, avis };
}
