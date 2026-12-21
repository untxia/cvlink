/**
 * Bibliothèque de CV FICTIFS : génère des CV français variés dont on connaît les bonnes réponses.
 * Noms, employeurs, villes et coordonnées sont tirés au hasard ; aucune personne réelle.
 * Même graine = mêmes CV : une baisse de qualité vient donc toujours du code.
 */
export interface CvFictif {
  texte: string;
  prenom: string;
  metier: string;
  /** Années dans le métier principal (dernier poste). */
  annees: number;
  habilitations: string[];
  dispo: "immediate" | "date" | "inconnue";
  /** Chaînes qui ne doivent JAMAIS apparaître dans la fiche préparée. */
  secrets: string[];
}

const PRENOMS = ["Amélie", "Bastien", "Chloé", "Driss", "Élodie", "Fabrice", "Gaëlle", "Hakim", "Iris", "Jean-Marc", "Kelly", "Loïc", "Maïté", "Nicolas", "Oumar", "Pauline", "Rachid", "Solène", "Théo", "Yasmine"];
const NOMS = ["ARRIETA", "Bonnefoy", "CHEVALLIER", "Delmas", "ETCHEVERRY", "Fontaine-Roy", "GUICHARD", "Haddad", "JOUBERT", "Kermarrec", "LARRALDE", "Montfort", "NAVARRO", "Ollivier", "PRADEL", "Quéméneur", "ROUSSILLON", "Tessier", "VIGNOLLES", "Zerrouki"];
const VILLES: [string, string][] = [["64100", "Bayonne"], ["17100", "Saintes"], ["33000", "Bordeaux"], ["40100", "Dax"], ["65000", "Tarbes"], ["16100", "Cognac"], ["79000", "Niort"]];
const SOCIETES = ["Norbavia Industrie", "Groupe Tarvel", "SARL Ostrelle", "Établissements Quintavel", "Vandrelis SA", "Coopérative Mirsolac", "Ateliers Bertavin", "Zephyrane Services"];
/** [appellation écrite dans le CV, identifiant attendu, mission] */
const METIERS: [string, string, string][] = [
  ["Cariste", "cariste", "Chargement et déchargement de camions, stockage en rack"], ["Préparatrice de commandes", "preparateur-commandes", "Prélèvement au scanner, emballage"],
  ["Magasinier", "magasinier", "Réception des marchandises, inventaires"], ["Opératrice de production", "agent-production", "Alimentation des machines, contrôle visuel"],
  ["Conducteur de ligne", "operateur-ligne", "Réglages simples, suivi de cadence"], ["Soudeur TIG", "soudeur", "Assemblage de pièces en inox"],
  ["Technicienne de maintenance", "technicien-maintenance", "Dépannage et entretien préventif"], ["Électricien bâtiment", "electricien", "Tirage de câbles, pose d'appareillage"],
  ["Maçon", "macon", "Montage de murs, enduits"], ["Peintre en bâtiment", "peintre", "Préparation des supports, finitions"],
  ["Plombier chauffagiste", "plombier", "Pose de sanitaires"], ["Menuisière", "menuisier", "Pose de fenêtres et de portes"],
  ["Chauffeur-livreur", "chauffeur-livreur", "Tournées quotidiennes, relation client"], ["Conducteur routier", "chauffeur-pl", "Livraisons régionales"],
  ["Agent d'entretien", "agent-entretien", "Nettoyage de bureaux"], ["Aide-soignante", "aide-soignant", "Aide à la toilette et aux repas"],
  ["Cuisinier", "cuisinier", "Préparation des plats, gestion des stocks"], ["Serveuse", "serveur", "Service en salle"],
  ["Vendeuse", "vendeur", "Conseil et encaissement"], ["Secrétaire", "secretaire", "Courriers, classement"],
  ["Comptable", "comptable", "Saisie des factures"], ["Jardinier paysagiste", "jardinier", "Taille, tonte, plantations"], ["Désosseur", "desosseur", "Parage de viandes"],
];
const HABS: [string, string[]][] = [
  ["CACES R489 catégories 1, 3 et 5", ["caces-r489-1", "caces-r489-3", "caces-r489-5"]], ["CACES 1-3", ["caces-r489-1", "caces-r489-3"]], ["Caces 5 (chariot rétractable)", ["caces-r489-5"]],
  ["SST à jour", ["sst"]], ["Habilitation électrique B1V, BR", ["hab-elec-b1v", "hab-elec-br"]], ["CACES R486 A et B", ["caces-r486-a", "caces-r486-b"]], ["", []],
];

function alea(graine: number) {
  let a = graine >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function genererCvs(nombre: number, graine = 2026): CvFictif[] {
  const r = alea(graine);
  const un = <T>(l: readonly T[]): T => l[Math.floor(r() * l.length)]!;
  const mm = (n: number) => String(n).padStart(2, "0");
  return Array.from({ length: nombre }, () => {
    const prenom = un(PRENOMS), nom = un(NOMS), [cp, ville] = un(VILLES);
    const [app, metier, mission] = un(METIERS);
    const [app2, , mission2] = un(METIERS.filter((m) => m[1] !== metier));
    const soc = un(SOCIETES), soc2 = un(SOCIETES.filter((s) => s !== soc));
    const [hab, habIds] = un(HABS);
    const annees = 1 + Math.floor(r() * 12), fin = 2025, debut = fin - annees, m = 1 + Math.floor(r() * 9);
    const tel = `06 ${mm(Math.floor(r() * 100))} ${mm(Math.floor(r() * 100))} ${mm(Math.floor(r() * 100))} ${mm(Math.floor(r() * 100))}`;
    const mail = `${nom.normalize("NFD").replace(/[^a-zA-Z]/g, "").toLowerCase()}@exemple.fr`;
    const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre"];
    const periode = un([
      `${debut} - ${fin}`, `${debut} – ${fin}`, `${debut} à ${fin}`, `${mm(m)}/${debut} – ${mm(m)}/${fin}`, `De ${MOIS[m - 1]} ${debut} à ${MOIS[m - 1]} ${fin}`,
    ]);
    const p2 = `${debut - 3} - ${debut}`;
    const exp = un([
      (p: string, a: string, s: string, mi: string) => `${p}  ${a}, ${s}, ${ville}\n${mi}.`,
      (p: string, a: string, s: string, mi: string) => `${a} chez ${s} (${p})\n- ${mi}`,
      (p: string, a: string, s: string, mi: string) => `${p}\n${a} — ${s}\n${mi}.`,
      (p: string, a: string, s: string, mi: string) => `• ${p} : ${a.toUpperCase()} | ${s}\n  ${mi} pour ${s}.`,
    ]);
    // Phrases pièges : employeurs, personnes et lieux glissés dans les missions
    const piege = un(["", "Travail chez Michelin avec M. Etcheberry", "Livraison pour Danone à Pau", "Contact : Sylvie Martin", "renfort chez leclerc", "Remplacement de Fatima sur le site d'Orthez"]);
    const nomComplet = nom === nom.toUpperCase() && r() < 0.5 ? `${nom} ${prenom}` : `${prenom} ${nom}`;
    const [dTxt, dispo] = un([["Disponible immédiatement", "immediate"], ["Disponibilité : immédiate", "immediate"], ["Disponible à partir du 12/01/2027", "date"], ["Disponible sous deux semaines", "date"], ["", "inconnue"]] as const);
    const tete = un([`${nomComplet}\n${tel} - ${mail}\n8 avenue des Acacias, ${cp} ${ville}`, `CURRICULUM VITAE\n\n${nomComplet}\n${cp} ${ville}\nTél : ${tel}\nEmail : ${mail}`]);
    const titreX = un(["EXPÉRIENCES PROFESSIONNELLES", "Expérience professionnelle", "Parcours professionnel :", "EXPÉRIENCE"]);
    const texte = [tete, un([app, app.toUpperCase(), ""]), "", titreX, exp(periode, app, soc, mission), piege && `${piege}.`, exp(p2, app2, soc2, mission2), "",
      un(["FORMATION", "Formations et diplômes"]), `CAP, ${ville}, ${debut - 4}`, "", un(["COMPÉTENCES", "Permis et habilitations"]), hab, "Permis B", dTxt].join("\n");
    return { texte, prenom, metier, annees, habilitations: habIds, dispo, secrets: [nom, tel, mail, cp, ville, soc, soc2, "Acacias", "Michelin", "Etcheberry", "Danone", "Sylvie", "leclerc", "Fatima", "Orthez"] };
  });
}
