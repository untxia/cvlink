/**
 * Lecture d'un CV PAR RÈGLES, sans modèle de langage (docs/ARCHITECTURE.md).
 * Texte brut (déjà extrait du PDF, du HTML…) → profil exploitable par l'agent :
 * métiers et années d'expérience, habilitations, permis, disponibilité, compétences.
 *
 * Les coordonnées repérées (e-mail, téléphone, code postal, ville) restent dans le profil
 * pour la base sécurisée ; elles ne servent jamais à chercher et ne sont jamais affichées.
 */
import { habilitationsDansTexte, metiersDansTexte, permisDansTexte, type Habilitation, type Permis } from "./referentiel.js";
import { detecterLangue, francisser, type Langue } from "./langues.js";
import { norm } from "./texte.js";

export interface ExperienceLue {
  debut: string;
  fin: string;
  /** Durée en mois. */
  mois: number;
  intitule: string;
  missions: string;
  /** Métier reconnu pour cette expérience. */
  metier: string | null;
}

export interface MetierProfil {
  id: string;
  libelle: string;
  /** Années d'expérience cumulées sur ce métier, au dixième. */
  annees: number;
  /** Ligne du CV qui le montre. */
  preuve: string;
}

export interface Disponibilite {
  type: "immediate" | "date" | "inconnue";
  /** AAAA-MM-JJ si `type` vaut « date ». */
  date?: string;
  preuve?: string;
}

export interface ProfilAgent {
  /** Langue du CV reconnue. */
  langue: Langue;
  prenom: string;
  nom: string;
  /** false : prénom et nom peut-être inversés, à vérifier par un humain. */
  prenomSur: boolean;
  contact: { email: string; telephone: string; codePostal: string; ville: string };
  poste_vise: string;
  metiers: MetierProfil[];
  experiences: ExperienceLue[];
  habilitations: Habilitation[];
  permis: Permis[];
  competences: string[];
  disponibilite: Disponibilite;
  /** Années d'expérience au total, sans double compte des périodes qui se chevauchent. */
  annees_total: number;
  /** Texte complet, pour la recherche par mots exacts. */
  texte: string;
  /** 0 à 1 : sous 0,6, le CV part en vérification humaine. */
  confiance: number;
  /** Intitulés d'expérience qu'aucun métier connu n'explique : à proposer au glossaire. */
  intitulesInconnus: string[];
}

export const SEUIL_VERIFICATION_AGENT = 0.6;

const MOIS: Record<string, number> = {
  jan: 1, janv: 1, janvier: 1, fev: 2, fevr: 2, fevrier: 2, mar: 3, mars: 3, avr: 4, avril: 4, mai: 5, juin: 6,
  juil: 7, juillet: 7, aou: 8, aout: 8, sep: 9, sept: 9, septembre: 9, oct: 10, octobre: 10, nov: 11, novembre: 11, dec: 12, decembre: 12,
};
const NOM_MOIS = "(janv(?:ier)?|fevr?(?:ier)?|mars?|avr(?:il)?|mai|juin|juil(?:let)?|aout?|sept?(?:embre)?|oct(?:obre)?|nov(?:embre)?|dec(?:embre)?)\\.?";
const DATE = `(?:(?:${NOM_MOIS}\\s+|(\\d{1,2})\\s*[/.-]\\s*)?((?:19|20)\\d{2}))`;
const MAINTENANT = "(aujourd'?hui|ce jour|a ce jour|present|actuel(?:lement)?|en cours|maintenant)";
// Groupes : 1-3 « depuis » ; 4-6 début ; 7-9 fin ; 10 « aujourd'hui »
const RE_PERIODE = new RegExp(
  `(?:depuis\\s+(?:le\\s+|l')?${DATE})|(?:(?:de|du|d')?\\s*${DATE}\\s*(?:-|a|au|jusqu'?(?:a|en))\\s*(?:${DATE}|${MAINTENANT}))`,
  "i",
);

interface AnneeMois { annee: number; mois: number }

function moisDepuisNom(nom: string): number | undefined {
  const n = nom.replace(/\.$/, "");
  return MOIS[n] ?? MOIS[n.slice(0, 4)] ?? MOIS[n.slice(0, 3)];
}

function lireDate(nomMois: string | undefined, numMois: string | undefined, annee: string | undefined, debut: boolean): AnneeMois | null {
  if (!annee) return null;
  let m = debut ? 1 : 12;
  if (nomMois) m = moisDepuisNom(nomMois) ?? m;
  else if (numMois) { const n = parseInt(numMois, 10); if (n >= 1 && n <= 12) m = n; }
  return { annee: parseInt(annee, 10), mois: m };
}

export interface Periode { debut: AnneeMois; fin: AnneeMois; enCours: boolean; index: number; longueur: number; texteDebut: string; texteFin: string }

/** Normalise caractère par caractère SANS changer la longueur : les positions restent celles de l'original. */
function normPositions(s: string): string {
  let out = "";
  for (const c of s) {
    const n = norm(c);
    out += n.length === 1 ? n : /\s/.test(c) ? " " : (n.charAt(0) || " ");
    if (c.length === 2) out += " "; // caractère hors BMP : garder l'alignement
  }
  return out;
}

/** Repère une période : « 2019 – 2023 », « sept. 2019 à aujourd'hui », « 03/2018 - 06/2020 », « depuis 2021 ». */
export function lirePeriode(ligne: string, aujourdHui: Date = new Date()): Periode | null {
  const m = RE_PERIODE.exec(normPositions(ligne));
  if (!m) return null;
  const lib = (mois: string | undefined, num: string | undefined, an: string | undefined, x: AnneeMois | null) =>
    (mois || num) && x ? `${String(x.mois).padStart(2, "0")}/${x.annee}` : an ?? "";
  const pos = {
    index: m.index, longueur: m[0].length,
    texteDebut: m[3] ? lib(m[1], m[2], m[3], lireDate(m[1], m[2], m[3], true)) : lib(m[4], m[5], m[6], lireDate(m[4], m[5], m[6], true)),
    texteFin: m[9] ? lib(m[7], m[8], m[9], lireDate(m[7], m[8], m[9], false)) : "aujourd'hui",
  };
  const now: AnneeMois = { annee: aujourdHui.getFullYear(), mois: aujourdHui.getMonth() + 1 };
  if (m[3]) return { debut: lireDate(m[1], m[2], m[3], true)!, fin: now, enCours: true, ...pos };
  const d = lireDate(m[4], m[5], m[6], true);
  if (!d) return null;
  if (m[10]) return { debut: d, fin: now, enCours: true, ...pos };
  let f = lireDate(m[7], m[8], m[9], false);
  if (!f) return null;
  // Année seule en fin de période : « 2017 – 2020 » compte 3 ans, pas 4 (ne jamais gonfler l'expérience).
  if (!m[7] && !m[8] && f.annee > d.annee) f = { annee: f.annee, mois: 1 };
  // « 2026 – 2026 » quand 2026 est l'année en cours : on s'arrête au mois actuel.
  if (f.annee === now.annee && !m[7] && !m[8] && f.mois > now.mois) f = { annee: f.annee, mois: now.mois };
  if (f.annee * 12 + f.mois < d.annee * 12 + d.mois) return null;
  return { debut: d, fin: f, enCours: false, ...pos };
}

function dureeMois(p: Periode): number {
  return Math.max(1, (p.fin.annee - p.debut.annee) * 12 + (p.fin.mois - p.debut.mois) + 1);
}

const TITRES = [
  { cle: "experience", re: /^(experiences?( professionnelles?)?|parcours( professionnel)?|emplois?|missions?( effectuees)?)$/ },
  { cle: "formation", re: /^(formations?|diplomes?|etudes|cursus|formations? et diplomes?)$/ },
  { cle: "competences", re: /^(competences?( cles| techniques| professionnelles)?|savoir[- ]faire|aptitudes|atouts|points forts)$/ },
  { cle: "langues", re: /^(langues?)$/ },
  { cle: "loisirs", re: /^(centres? d'interets?|loisirs|interets|activites extra[- ]professionnelles)$/ },
  { cle: "permis", re: /^(permis|habilitations?|certifications?|permis et habilitations|caces et habilitations)$/ },
  { cle: "profil", re: /^(profil|a propos|objectif|resume|presentation)$/ },
];

function titreSection(ligne: string): string | null {
  const l = norm(ligne).replace(/[^a-z' -]/g, "").replace(/\s+/g, " ").trim().replace(/^(mes|mon) /, "");
  if (!l || l.length > 45) return null;
  for (const t of TITRES) if (t.re.test(l)) return t.cle;
  return null;
}

const RE_EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const RE_TEL = /(?:\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4}/;
const RE_CP_VILLE = /\b(\d{5})\s+([A-ZÀ-Ÿ][\wÀ-ÿ' -]{1,40})/;

function iso(a: number, m: number, j: number): string {
  return `${a}-${String(m).padStart(2, "0")}-${String(j).padStart(2, "0")}`;
}

export function lireDisponibilite(texte: string, aujourdHui: Date = new Date()): Disponibilite {
  for (const ligne of String(texte ?? "").split(/\r?\n/)) {
    const l = norm(ligne);
    if (!/disponib|libre |des que possible/.test(l)) continue;
    if (/immediat|de suite|tout de suite|des maintenant|des que possible|des aujourd/.test(l)) return { type: "immediate", preuve: ligne.trim() };
    const d = l.match(/(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*((?:20)?\d{2})/);
    if (d) {
      const [, jj = "1", mm = "1", aa = ""] = d;
      const an = aa.length === 2 ? 2000 + parseInt(aa, 10) : parseInt(aa, 10);
      return { type: "date", date: iso(an, parseInt(mm, 10), parseInt(jj, 10)), preuve: ligne.trim() };
    }
    const sem = l.match(/sous\s+(\d+|une|deux|trois|quatre)\s+semaines?/);
    if (sem) {
      const mot = sem[1] ?? "1";
      const n = ({ une: 1, deux: 2, trois: 3, quatre: 4 } as Record<string, number>)[mot] ?? parseInt(mot, 10);
      const dt = new Date(aujourdHui.getTime() + n * 7 * 86400000);
      return { type: "date", date: iso(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()), preuve: ligne.trim() };
    }
    const mn = l.match(new RegExp(`(?:a partir d[eu']\\s*|en |des )${NOM_MOIS}\\s*((?:20)\\d{2})?`));
    if (mn) {
      const mo = moisDepuisNom(mn[1] ?? "") ?? 1;
      let an = mn[2] ? parseInt(mn[2], 10) : aujourdHui.getFullYear();
      if (!mn[2] && mo < aujourdHui.getMonth() + 1) an++;
      return { type: "date", date: iso(an, mo, 1), preuve: ligne.trim() };
    }
  }
  return { type: "inconnue" };
}

const PARTICULES = new Set(["de", "du", "des", "la", "le", "da", "el", "ben", "d'"]);
const casseNom = (w: string) => w.toLowerCase().replace(/(^|[-'’])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());

/**
 * Prénom et nom. « MARTIN Sophie » : le mot tout en majuscules est le nom de famille.
 * `sur` vaut false quand l'ordre ne peut pas être deviné (« MARTIN SOPHIE ») : à vérifier par un humain.
 */
function lireIdentite(brut: string, lignes: string[], glossaire: ReadonlyMap<string, string>): { prenom: string; nom: string; sur: boolean } {
  const champ = (re: RegExp) => brut.match(re)?.[1]?.trim() ?? "";
  const pChamp = champ(/^[ \t]*pr[ée]nom[ \t]*:[ \t]*([\p{L}'’-]+)/imu);
  if (pChamp) return { prenom: casseNom(pChamp), nom: champ(/^[ \t]*nom(?: de famille)?[ \t]*:[ \t]*([\p{L}'’ -]+)/imu), sur: true };
  for (const l of lignes.slice(0, 6)) {
    const t = l.replace(/^(m\.|mme|mlle|monsieur|madame)\s+/i, "").trim();
    if (!t || RE_EMAIL.test(t) || /\d/.test(t) || titreSection(t) || /^(cv|curriculum)\b/i.test(t)) continue;
    const ms = t.split(/\s+/);
    if (ms.length < 2 || ms.length > 5 || metiersDansTexte(t, glossaire).length) continue;
    if (!ms.every((w, i) => /^\p{Lu}[\p{L}'’-]*$/u.test(w) || (i > 0 && PARTICULES.has(w.toLowerCase())))) continue;
    const majuscules = (w: string) => w.length > 1 && w === w.toUpperCase();
    const noms = ms.filter(majuscules);
    const autres = ms.filter((w) => !majuscules(w) && !PARTICULES.has(w.toLowerCase()));
    if (noms.length && autres.length) return { prenom: casseNom(autres[0]!), nom: ms.filter((w) => w !== autres[0]).join(" "), sur: true };
    return { prenom: casseNom(ms[0]!), nom: ms.slice(1).join(" "), sur: !noms.length };
  }
  return { prenom: "", nom: "", sur: false };
}

/**
 * Lit un CV en texte. `glossaire` : appellations propres à la société → identifiant de métier.
 * `aujourdHui` sert aux périodes « à aujourd'hui » (fixé dans les tests).
 */
export function lireCv(
  texte: string,
  options: { glossaire?: ReadonlyMap<string, string>; aujourdHui?: Date } = {},
): ProfilAgent {
  const glossaire = options.glossaire ?? new Map<string, string>();
  const aujourdHui = options.aujourdHui ?? new Date();
  const original = String(texte ?? "").replace(/\r/g, "");
  const langue = detecterLangue(original);
  const brut = francisser(original, langue);
  const lignes = brut.split("\n").map((l) => l.replace(/^[\s•·▪●■◦*–-]+/, "").trimEnd());

  // Identité et coordonnées (pour la base sécurisée, jamais pour chercher)
  const email = original.match(RE_EMAIL)?.[0] ?? "";
  const telephone = original.match(RE_TEL)?.[0] ?? "";
  const cpv = original.match(RE_CP_VILLE);
  const { prenom, nom, sur: prenomSur } = lireIdentite(brut, lignes, glossaire);

  // Sections et expériences
  let section = "debut";
  const experiences: ExperienceLue[] = [];
  const competences: string[] = [];
  const periodes: Periode[] = [];
  let courante: ExperienceLue | null = null;
  const fermer = () => { if (courante) { experiences.push(courante); courante = null; } };

  for (let i = 0; i < lignes.length; i++) {
    const ligne = (lignes[i] ?? "").trim();
    if (!ligne) continue;
    const titre = titreSection(ligne);
    if (titre) { fermer(); section = titre; continue; }
    const p = section === "formation" || section === "loisirs" || section === "langues" ? null : lirePeriode(ligne, aujourdHui);
    if (p) {
      fermer();
      let intitule = (ligne.slice(0, p.index) + " " + ligne.slice(p.index + p.longueur)).replace(/^[\s:|,–—-]+|[\s:|,–—-]+$/g, "").trim();
      if (!intitule) {
        // Intitulé sur la ligne suivante
        let j = i + 1;
        while (j < lignes.length && !(lignes[j] ?? "").trim()) j++;
        const suivante = (lignes[j] ?? "").trim();
        if (suivante && !lirePeriode(suivante, aujourdHui) && !titreSection(suivante)) { intitule = suivante; i = j; }
      }
      courante = {
        debut: p.texteDebut, fin: p.texteFin,
        mois: dureeMois(p), intitule: intitule.slice(0, 120), missions: "", metier: null,
      };
      periodes.push(p);
      continue;
    }
    if (courante && section !== "competences" && section !== "permis") {
      courante.missions = (courante.missions ? courante.missions + " " : "") + ligne;
      continue;
    }
    if (section === "competences") {
      for (const c of ligne.split(/\s*[,;•·|]\s*/)) if (c.trim().length > 1 && competences.length < 30) competences.push(c.trim().slice(0, 80));
    }
  }
  fermer();

  // Métier de chaque expérience : d'abord l'intitulé, puis les missions
  const intitulesInconnus: string[] = [];
  for (const e of experiences) {
    const parIntitule = metiersDansTexte(e.intitule, glossaire);
    const choix = parIntitule[0] ?? metiersDansTexte(e.missions, glossaire)[0];
    e.metier = choix ? choix.id : null;
    if (!parIntitule.length && e.intitule) intitulesInconnus.push(e.intitule);
  }

  // Années par métier
  const parMetier = new Map<string, MetierProfil & { brut: number }>();
  for (const e of experiences) {
    if (!e.metier) continue;
    const cur = parMetier.get(e.metier);
    if (cur) cur.brut += e.mois / 12;
    else {
      const lib = metiersDansTexte(e.intitule || e.missions, glossaire).find((x) => x.id === e.metier)?.libelle ?? e.metier;
      parMetier.set(e.metier, { id: e.metier, libelle: lib, annees: 0, brut: e.mois / 12,
        preuve: `${e.debut} – ${e.fin} : ${e.intitule || e.missions}`.slice(0, 120) });
    }
  }
  // Métiers cités en tête de CV sans expérience datée : connus, 0 an
  const tete = lignes.slice(0, 12);
  for (const m of metiersDansTexte(tete.join("\n"), glossaire)) {
    if (parMetier.has(m.id)) continue;
    const l = tete.find((x) => metiersDansTexte(x, glossaire).some((y) => y.id === m.id)) ?? m.libelle;
    parMetier.set(m.id, { id: m.id, libelle: m.libelle, annees: 0, brut: 0, preuve: l.trim().slice(0, 120) });
  }
  const metiers: MetierProfil[] = [...parMetier.values()]
    .map(({ brut, ...m }) => ({ ...m, annees: Math.round(brut * 10) / 10 }))
    .sort((a, b) => b.annees - a.annees);

  // Années au total, sans double compte
  const occupe = new Set<number>();
  for (const p of periodes) for (let k = p.debut.annee * 12 + p.debut.mois; k <= p.fin.annee * 12 + p.fin.mois; k++) occupe.add(k);
  const annees_total = Math.round((occupe.size / 12) * 10) / 10;

  // Poste visé : ligne de titre en tête de CV, sinon métier principal
  let poste_vise = "";
  for (const l of tete) {
    if (l.trim().length < 80 && !lirePeriode(l, aujourdHui) && metiersDansTexte(l, glossaire).length) { poste_vise = l.trim(); break; }
  }
  if (!poste_vise && metiers[0]) poste_vise = metiers[0].libelle;

  const habilitations = habilitationsDansTexte(brut);
  const permis = permisDansTexte(brut);
  const disponibilite = lireDisponibilite(brut, aujourdHui);

  // Confiance : que sait-on vraiment de ce CV ?
  let confiance = 0.2;
  if (brut.trim().length >= 200) confiance += 0.1;
  if (experiences.length) confiance += 0.25;
  if (metiers.length) confiance += 0.25;
  if (experiences.length && experiences.every((e) => e.metier)) confiance += 0.1;
  if (prenom) confiance += 0.05;
  if (disponibilite.type !== "inconnue" || habilitations.length || competences.length) confiance += 0.05;
  confiance = Math.min(1, Math.round(confiance * 100) / 100);

  return {
    langue, prenom, nom, prenomSur,
    contact: { email, telephone, codePostal: cpv?.[1] ?? "", ville: cpv?.[2]?.trim() ?? "" },
    poste_vise, metiers, experiences, habilitations, permis, competences, disponibilite, annees_total,
    texte: brut, confiance, intitulesInconnus,
  };
}
