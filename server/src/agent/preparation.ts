/**
 * Prépare la fiche montrable d'un candidat à partir d'un CV brut, par règles.
 * Principe : ne laisser passer que ce qui est RECONNU (métier, habilitation, durée).
 * L'intitulé d'origine n'est jamais recopié, car il contient souvent l'employeur ou la ville.
 */
import { findResidualPii, sanitizeCvText } from "../sanitize.js";
import { lireDemande } from "./demande.js";
import { LANGUES } from "./langues.js";
import { lireCv, SEUIL_VERIFICATION_AGENT, type ProfilAgent } from "./extraction.js";
import { glossaireVersCarte, rechercher, type Equivalence } from "./moteur.js";
import { metierParId, metiersDansTexte } from "./referentiel.js";
import { mots, norm } from "./texte.js";

export interface FichePreparee {
  prenom: string;
  poste: string;
  annees_experience: number;
  dispo: "Immédiate" | "Sous 1 semaine" | "Sous 2 semaines" | "À confirmer";
  competences: string[];
  points_forts: string;
  experiences: [string, string, string][];
  alerte: string | null;
}

/** Mots de l'intitulé qui ne sont pas le métier : employeur, ville… À bannir des missions. */
function motsSensibles(profil: ProfilAgent, carte: ReadonlyMap<string, string>): Set<string> {
  const out = new Set<string>();
  for (const e of profil.experiences) {
    const connus = new Set(metiersDansTexte(e.intitule, carte).flatMap((m) => mots(m.terme)));
    for (const w of mots(e.intitule)) if (w.length > 2 && !connus.has(w)) out.add(w);
  }
  for (const t of [profil.nom, profil.contact.ville]) for (const w of mots(t)) if (w.length > 2) out.add(w);
  return out;
}

/** Sigles et outils de métier qu'on peut laisser en majuscules dans une mission. */
const SIGLES = new Set("caces sst tig mig mag arc haccp gmao ehpad btp vrd vl pl spl epi cn cnc erp wms sap excel word pack office inox iso qhse tp ht bt inox r489 r486 r482 b0 b1v b2v br bs h0".split(" "));

/** Dans le doute, la phrase est retirée : un nom propre peut être un employeur, une ville ou une personne. */
function phraseSure(phrase: string, interdits: ReadonlySet<string>): boolean {
  if (/\b(chez|contact|references?|mme|mlle|monsieur|madame|societe|entreprise|groupe|ets|etablissements?|sarl|sas|clinique|hopital|residence)\b|\bm\.\s/.test(norm(phrase))) return false;
  const ms = phrase.match(/[\p{L}\d][\p{L}\d'’-]*/gu) ?? [];
  if (ms.some((w, i) => i > 0 && /^\p{Lu}/u.test(w) && !SIGLES.has(norm(w)))) return false;
  if (ms[0] && ms[0].length > 1 && ms[0] === ms[0].toUpperCase() && /\p{L}/u.test(ms[0]) && !SIGLES.has(norm(ms[0]))) return false;
  return !/\[|@|https?:|www\./.test(phrase) && findResidualPii(phrase).length === 0 && !mots(phrase).some((w) => interdits.has(w));
}

function missionsSures(texte: string, interdits: ReadonlySet<string>): string {
  const propre = sanitizeCvText(texte).text;
  return propre.replace(/\b(M|Mr|Mme|Mlle|Dr|St|Ste|Ets)\.\s+/g, "$1. \u0001").split(/(?<=[.;!?])\s+(?!\u0001)|\n+/).map((x) => x.trim()).filter((x) => x.split(/\s+/).length > 1 && !x.includes("\u0001") && phraseSure(x, interdits)).join(" ").slice(0, 200);
}

export function preparerFiche(
  texte: string,
  options: { besoin?: string; glossaire?: readonly Equivalence[]; aujourdHui?: Date } = {},
): { ok: true; fiche: FichePreparee; profil: ProfilAgent } | { ok: false; raison: string } {
  const aujourdHui = options.aujourdHui ?? new Date();
  const carte = glossaireVersCarte(options.glossaire ?? []);
  const profil = lireCv(texte, { glossaire: carte, aujourdHui });
  if (!profil.prenom) return { ok: false, raison: "Prénom introuvable : mettez « Prénom NOM » sur la première ligne du CV." };
  if (!profil.metiers.length) return { ok: false, raison: "Aucun métier connu dans ce CV. Vérifiez le texte, ou ajoutez le métier au glossaire." };

  const interdits = motsSensibles(profil, carte);
  const alertes: string[] = [];
  if (!profil.prenomSur) alertes.push("Vérifiez que c'est bien le prénom et pas le nom de famille.");
  const experiences: [string, string, string][] = profil.experiences.slice(0, 3).map((e) => {
    const lib = e.metier ? metierParId(e.metier)?.libelle ?? "Métier à préciser" : "Métier à préciser";
    const an = (x: string) => (x.includes("/") ? x.split("/")[1]! : x);
    return [`${an(e.debut)} – ${an(e.fin)}`, lib, profil.langue === "fr" ? missionsSures(e.missions, interdits) : ""];
  });
  if (experiences.some((e) => e[1] === "Métier à préciser")) alertes.push("Un intitulé de poste n'a pas été reconnu.");

  const competences = [
    ...profil.habilitations.map((h) => h.libelle.replace(/ \(.*\)$/, "")),
    ...profil.permis.map((p) => `Permis ${p.categorie}`),
    // CV étranger : les textes libres ne sont ni traduits ni affichés, seulement ce qui est reconnu.
    ...(profil.langue === "fr" ? profil.competences : []).filter((c) => c.length <= 40 && !/caces|permis|habilitation|disponib|\bsst\b/.test(norm(c)) && phraseSure(c, interdits)),
  ].slice(0, 4);

  const d = profil.disponibilite;
  let dispo: FichePreparee["dispo"] = "À confirmer";
  if (d.type === "immediate") dispo = "Immédiate";
  else if (d.type === "date" && d.date) {
    const jours = (new Date(d.date + "T12:00:00").getTime() - aujourdHui.getTime()) / 86400000;
    if (jours <= 0) dispo = "Immédiate";
    else if (jours <= 7.5) dispo = "Sous 1 semaine";
    else if (jours <= 14.5) dispo = "Sous 2 semaines";
  }

  let points_forts = `${metierParId(profil.metiers[0]!.id)?.libelle}${competences.length ? `, ${competences.slice(0, 3).join(", ")}` : ""}.`;
  if (options.besoin?.trim()) {
    const r = rechercher(lireDemande(options.besoin, { glossaire: carte, aujourdHui }), [{ id: "x", prenom: profil.prenom, profil }], { aujourdHui });
    const p = r.propositions[0];
    if (p) {
      points_forts = p.raison;
      const manque = p.criteres.filter((c) => c.statut !== "oui").map((c) => c.critere);
      if (manque.length) alertes.push(`À confirmer pour ce besoin : ${manque.join(", ")}.`);
    } else alertes.push("Ce parcours ne correspond pas au besoin indiqué.");
  }
  if (profil.langue !== "fr") alertes.push(`CV en ${LANGUES[profil.langue]} lu par règles : faites relire la fiche.`);
  if (profil.confiance < SEUIL_VERIFICATION_AGENT) alertes.push("CV difficile à lire : vérifiez toute la fiche.");
  if (dispo === "À confirmer") alertes.push("Disponibilité à confirmer.");

  return {
    ok: true, profil,
    fiche: {
      prenom: profil.prenom, poste: metierParId(profil.metiers[0]!.id)?.libelle ?? "", annees_experience: Math.floor(profil.annees_total + 0.05),
      dispo, competences, points_forts, experiences, alerte: alertes.length ? alertes.join(" ") : null,
    },
  };
}
