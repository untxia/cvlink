/**
 * Moteur de l'agent interne : pour une demande, retrouve et classe les candidats,
 * vérifie chaque critère avec la ligne du CV qui le prouve, et rédige une raison en phrase type.
 * Pas de modèle de langage : règles, référentiel, glossaire de la société et tri appris (apprentissage.ts).
 *
 * Le périmètre géographique est appliqué AVANT, par le code (distance.ts) : ce module ne voit
 * ni adresse ni distance, et ne juge jamais sur l'âge, le sexe, l'origine, la santé ou le lieu de vie.
 */
import type { Demande } from "./demande.js";
import type { ProfilAgent } from "./extraction.js";
import { lienMetiers, libelleHabilitation, metierParId, metiersDansTexte } from "./referentiel.js";
import { mots, motsProches, norm } from "./texte.js";

export interface CandidatAgent {
  id: string;
  prenom: string;
  profil: ProfilAgent;
}

/** Équivalence validée par un humain : « a » et « b » désignent la même chose pour cette société. */
export interface Equivalence { a: string; b: string }

export type Statut = "oui" | "non" | "a_confirmer";
export interface Critere { critere: string; statut: Statut; preuve: string }

export interface Caracteristiques {
  metier: number;
  voisin: number;
  texte: number;
  habilitations: number;
  experience: number;
  dispo: number;
  nons: number;
  aConfirmer: number;
}
export type Poids = Caracteristiques & { biais: number };

export const POIDS_DEFAUT: Readonly<Poids> = Object.freeze({
  metier: 3, voisin: 1.5, texte: 2, habilitations: 1.5, experience: 1, dispo: 1, nons: -2, aConfirmer: -0.3, biais: -3,
});
export const CARACTERISTIQUES = ["metier", "voisin", "texte", "habilitations", "experience", "dispo", "nons", "aConfirmer"] as const;

export interface Proposition {
  id: string;
  prenom: string;
  adequation: "Forte" | "Possible";
  raison: string;
  criteres: Critere[];
  /** 0 à 1. */
  score: number;
  caracteristiques: Caracteristiques;
  lien: "identique" | "voisin" | "texte";
  /** Métier du candidat retenu pour la comparaison. */
  metierCandidat: string | null;
}

export interface ResultatRecherche {
  propositions: Proposition[];
  /** Nombre de candidats examinés (après le périmètre). */
  examines: number;
  /** Candidats écartés parce que leur parcours ne correspond pas. */
  ecartes: number;
  /** Équivalences que l'agent a utilisées sans qu'elles soient validées : à proposer au recruteur. */
  equivalencesProposees: Equivalence[];
  /** Phrase pour le recruteur quand rien ne convient ou que la demande est floue ; sinon null. */
  remarque: string | null;
}

/** Transforme le glossaire de la société en appellations → métier, pour la lecture des CV et des demandes. */
export function glossaireVersCarte(glossaire: readonly Equivalence[]): Map<string, string> {
  const carte = new Map<string, string>();
  for (let tour = 0; tour < 2; tour++) {
    for (const { a, b } of glossaire) {
      const ma = metiersDansTexte(a, carte)[0]?.id;
      const mb = metiersDansTexte(b, carte)[0]?.id;
      if (ma && !mb) carte.set(norm(b), ma);
      if (mb && !ma) carte.set(norm(a), mb);
    }
  }
  return carte;
}

function sigmoide(x: number): number { return 1 / (1 + Math.exp(-x)); }

export function scorer(c: Caracteristiques, poids: Poids = POIDS_DEFAUT): number {
  let s = poids.biais;
  for (const k of CARACTERISTIQUES) s += poids[k] * c[k];
  return sigmoide(s);
}

function ajouterJours(d: Date, j: number): string {
  const x = new Date(d.getTime() + j * 86400000);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}

function formatDate(iso: string): string {
  const [a, m, j] = iso.split("-");
  return `${j}/${m}/${a}`;
}

function ans(n: number): string {
  if (n <= 0) return "durée non précisée";
  if (n < 1) return `${Math.max(1, Math.round(n * 12))} mois`;
  const r = Math.floor(n + 0.05); // arrondi vers le bas : ne pas gonfler l'expérience
  return `${r} an${r > 1 ? "s" : ""}`;
}

/** Mots de la demande élargis avec le glossaire (si « a » est dans la demande, on cherche aussi « b »). */
function motsRecherche(demande: Demande, glossaire: readonly Equivalence[]): string[] {
  const set = new Set(demande.motsCles);
  const t = norm(demande.texte);
  for (const { a, b } of glossaire) {
    if (t.includes(norm(a))) mots(b).forEach((w) => set.add(w));
    if (t.includes(norm(b))) mots(a).forEach((w) => set.add(w));
  }
  for (const id of demande.metiers) {
    const lib = metierParId(id)?.libelle;
    if (lib) mots(lib).forEach((w) => set.add(w));
  }
  return [...set];
}

export function rechercher(
  demande: Demande,
  candidats: readonly CandidatAgent[],
  options: { glossaire?: readonly Equivalence[]; poids?: Poids; max?: number; aujourdHui?: Date } = {},
): ResultatRecherche {
  const glossaire = options.glossaire ?? [];
  const poids = options.poids ?? POIDS_DEFAUT;
  const max = options.max ?? 5;
  const aujourdHui = options.aujourdHui ?? new Date();
  const requete = motsRecherche(demande, glossaire);

  // Poids des mots (rareté parmi les candidats examinés)
  const sacs = candidats.map((c) => new Set(mots(c.profil.texte)));
  const idf = new Map<string, number>();
  for (const w of requete) {
    const df = sacs.filter((s) => s.has(w) || (w.length >= 6 && [...s].some((x) => motsProches(x, w)))).length;
    idf.set(w, Math.log(1 + (candidats.length + 1) / (df + 0.5)));
  }
  const idfTotal = [...idf.values()].reduce((a, b) => a + b, 0) || 1;

  // Métiers déclarés équivalents par la société (deux métiers connus, validés par un humain)
  const valides = new Set<string>();
  for (const { a, b } of glossaire) {
    const ma = metiersDansTexte(a)[0]?.id;
    const mb = metiersDansTexte(b)[0]?.id;
    if (ma && mb && ma !== mb) { valides.add(`${ma}|${mb}`); valides.add(`${mb}|${ma}`); }
  }

  const propositions: Proposition[] = [];
  const equivalences = new Map<string, Equivalence>();
  let ecartes = 0;

  candidats.forEach((cand, i) => {
    const p = cand.profil;
    const sac = sacs[i]!;
    let couvert = 0;
    for (const w of requete) if (sac.has(w) || (w.length >= 6 && [...sac].some((x) => motsProches(x, w)))) couvert += idf.get(w) ?? 0;
    const texte = Math.min(1, couvert / idfTotal);

    // Meilleur lien de métier
    let lien: Proposition["lien"] = "texte";
    let metierCand: ProfilAgent["metiers"][number] | null = null;
    let metierDemande: string | null = demande.metiers[0] ?? null;
    for (const dm of demande.metiers) {
      for (const cm of p.metiers) {
        const l = valides.has(`${dm}|${cm.id}`) ? "identique" : lienMetiers(dm, cm.id);
        if (l === "identique" && (lien !== "identique" || (metierCand && cm.annees > metierCand.annees))) { lien = "identique"; metierCand = cm; metierDemande = dm; }
        else if (l === "voisin" && lien === "texte") { lien = "voisin"; metierCand = cm; metierDemande = dm; }
      }
    }

    const pertinent = demande.metiers.length ? lien !== "texte" || texte >= 0.45 : texte >= 0.25;
    if (!pertinent) { ecartes++; return; }

    const criteres: Critere[] = [];
    const libDemande = metierDemande ? metierParId(metierDemande)?.libelle ?? metierDemande : "";
    if (demande.metiers.length) {
      if (lien === "identique" && metierCand) criteres.push({ critere: libDemande, statut: "oui", preuve: `${metierCand.id === metierDemande ? "" : "équivalence validée : "}${ans(metierCand.annees)} · ${metierCand.preuve}` });
      else if (lien === "voisin" && metierCand) criteres.push({ critere: libDemande, statut: "a_confirmer", preuve: `métier proche : ${metierCand.libelle} (${ans(metierCand.annees)})` });
      else criteres.push({ critere: libDemande, statut: "a_confirmer", preuve: "mots de la demande trouvés dans le CV, métier à confirmer" });
    }
    let habOk = 0;
    for (const h of demande.habilitations) {
      const trouve = p.habilitations.find((x) => x.id === h);
      if (trouve) habOk++;
      criteres.push({ critere: libelleHabilitation(h), statut: trouve ? "oui" : "a_confirmer", preuve: trouve ? trouve.preuve : "absent du CV" });
    }
    for (const pe of demande.permis) {
      const trouve = p.permis.find((x) => x.categorie === pe);
      if (trouve) habOk++;
      criteres.push({ critere: `Permis ${pe}`, statut: trouve ? "oui" : "a_confirmer", preuve: trouve ? trouve.preuve : "absent du CV" });
    }
    const nbExig = demande.habilitations.length + demande.permis.length;

    let experience = 0.5;
    if (demande.experienceMin > 0) {
      if (lien === "identique" && metierCand) {
        const ok = metierCand.annees >= demande.experienceMin;
        experience = ok ? 1 : 0;
        criteres.push({ critere: `${demande.experienceMin} an${demande.experienceMin > 1 ? "s" : ""} d'expérience`, statut: ok ? "oui" : "non", preuve: `${ans(metierCand.annees)} comme ${metierCand.libelle.toLowerCase()}` });
      } else {
        criteres.push({ critere: `${demande.experienceMin} an${demande.experienceMin > 1 ? "s" : ""} d'expérience`, statut: "a_confirmer", preuve: "expérience dans un métier proche seulement" });
      }
    } else if (lien === "identique" && metierCand && metierCand.annees >= 1) experience = 1;

    let dispo = 0.5;
    const dc = p.disponibilite;
    const limite = demande.debut.type === "date" && demande.debut.date ? demande.debut.date : demande.debut.type === "immediate" ? ajouterJours(aujourdHui, 7) : null;
    if (limite) {
      let st: Statut = "a_confirmer";
      let preuve = "disponibilité absente du CV";
      if (dc.type === "immediate") { st = "oui"; preuve = dc.preuve ?? "disponible immédiatement"; }
      else if (dc.type === "date" && dc.date) { st = dc.date <= limite ? "oui" : "non"; preuve = `disponible le ${formatDate(dc.date)}`; }
      dispo = st === "oui" ? 1 : st === "non" ? 0 : 0.5;
      criteres.push({ critere: demande.debut.type === "date" ? `Début le ${formatDate(limite)}` : "Début rapide", statut: st, preuve });
    } else if (dc.type === "immediate") dispo = 1;

    const nons = criteres.filter((c) => c.statut === "non").length;
    const aConfirmer = criteres.filter((c) => c.statut === "a_confirmer").length;
    const caracteristiques: Caracteristiques = {
      metier: lien === "identique" ? 1 : 0,
      voisin: lien === "voisin" ? 1 : 0,
      texte,
      habilitations: nbExig ? habOk / nbExig : 1,
      experience, dispo, nons, aConfirmer,
    };
    const forte = (lien === "identique" || (!demande.metiers.length && texte >= 0.6)) && nons === 0 && habOk === nbExig;

    // Raison en phrase type, à partir des critères vérifiés
    const morceaux: string[] = [];
    if (lien === "identique" && metierCand) morceaux.push(`${metierCand.libelle} : ${ans(metierCand.annees)} d'expérience`);
    else if (lien === "voisin" && metierCand) morceaux.push(`Compétences proches : ${metierCand.libelle.toLowerCase()} (${ans(metierCand.annees)})`);
    else morceaux.push("Parcours qui reprend les mots de la demande");
    const habTrouvees = criteres.filter((c) => c.statut === "oui" && (c.critere.startsWith("CACES") || c.critere.startsWith("Permis") || c.critere.startsWith("Habilitation") || c.critere.startsWith("SST")));
    if (habTrouvees.length) morceaux.push(`${habTrouvees.map((c) => c.critere.replace(/ \(.*\)$/, "")).join(", ")} au CV`);
    if (dc.type === "immediate") morceaux.push("disponible immédiatement");
    else if (dc.type === "date" && dc.date) morceaux.push(`disponible le ${formatDate(dc.date)}`);

    if (lien === "voisin" && metierCand && metierDemande) {
      const key = `${metierDemande}|${metierCand.id}`;
      equivalences.set(key, { a: libDemande.toLowerCase(), b: metierCand.libelle.toLowerCase() });
    }

    propositions.push({
      id: cand.id, prenom: cand.prenom,
      adequation: forte ? "Forte" : "Possible",
      raison: morceaux.join(" · ") + ".",
      criteres, score: Math.round(scorer(caracteristiques, poids) * 1000) / 1000,
      caracteristiques, lien, metierCandidat: metierCand?.id ?? null,
    });
  });

  propositions.sort((a, b) => b.score - a.score || (b.adequation === "Forte" ? 1 : 0) - (a.adequation === "Forte" ? 1 : 0));
  const retenues = propositions.slice(0, max);
  // Ne proposer au glossaire que des équivalences réellement utilisées par les profils retenus
  const utilisees = new Set(retenues.filter((p) => p.lien === "voisin").map((p) => p.metierCandidat));
  const equivalencesProposees = [...equivalences.entries()].filter(([k]) => utilisees.has(k.split("|")[1] ?? "")).map(([, v]) => v).slice(0, 3);

  let remarque: string | null = null;
  if (!demande.metiers.length && !demande.motsCles.length) remarque = "La demande est trop vague : précisez le métier recherché.";
  else if (!retenues.length) remarque = demande.metiers.length
    ? "Aucun candidat de cette zone n'a ce métier ni un métier proche. Élargissez la zone ou ajoutez une équivalence au glossaire."
    : "Aucun métier connu dans la demande et aucun CV ne reprend ses mots. Précisez le métier, ou ajoutez-le au glossaire.";
  else if (!demande.metiers.length) remarque = "Métier non reconnu : profils trouvés sur les mots de la demande. Ajoutez le métier au glossaire pour de meilleurs résultats.";

  return { propositions: retenues, examines: candidats.length, ecartes, equivalencesProposees, remarque };
}
