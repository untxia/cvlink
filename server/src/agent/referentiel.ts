/**
 * Référentiel de départ de l'agent : métiers courants de l'intérim et du recrutement,
 * avec leurs appellations et les métiers voisins (compétences transférables),
 * puis les habilitations et permis reconnus.
 *
 * C'est le glossaire « du jour 1 », avant tout CV et tout retour. Il s'inspire du
 * référentiel ROME de France Travail ; l'import complet du ROME (données ouvertes)
 * l'élargira. Chaque société l'enrichit ensuite avec son propre glossaire validé.
 */
import { norm } from "./texte.js";

export interface Metier {
  id: string;
  libelle: string;
  /** Appellations reconnues dans un CV ou une demande (forme normale, sans accents). */
  termes: string[];
  famille: string;
  /** Métiers dont les compétences se transfèrent bien vers celui-ci (et réciproquement). */
  voisins: string[];
}

export const METIERS: readonly Metier[] = [
  // Logistique
  { id: "cariste", libelle: "Cariste", famille: "logistique", voisins: ["magasinier", "preparateur-commandes"],
    termes: ["cariste", "conducteur de chariot", "conductrice de chariot", "chariot elevateur", "conducteur d'engins de manutention", "cariste magasinier"] },
  { id: "preparateur-commandes", libelle: "Préparateur de commandes", famille: "logistique", voisins: ["magasinier", "cariste", "manutentionnaire"],
    termes: ["preparateur de commandes", "preparatrice de commandes", "preparateur commandes", "preparatrice commandes", "picking", "preparateur logistique", "preparatrice logistique"] },
  { id: "magasinier", libelle: "Magasinier", famille: "logistique", voisins: ["preparateur-commandes", "cariste"],
    termes: ["magasinier", "magasiniere", "employe de stockage", "employee de stockage", "employee polyvalente de stockage", "employe polyvalent de stockage", "gestionnaire de stock", "agent logistique", "agente logistique", "agent de quai"] },
  { id: "manutentionnaire", libelle: "Manutentionnaire", famille: "logistique", voisins: ["preparateur-commandes", "magasinier", "agent-production"],
    termes: ["manutentionnaire", "agent de manutention", "docker"] },
  // Industrie
  { id: "agent-production", libelle: "Agent de production", famille: "industrie", voisins: ["operateur-ligne", "agent-conditionnement", "operateur-agroalimentaire", "manutentionnaire"],
    termes: ["agent de production", "agente de production", "operateur de production", "operatrice de production", "ouvrier de production", "ouvriere de production", "ouvrier d'usine", "ouvriere d'usine", "employe de production", "agent de fabrication"] },
  { id: "operateur-ligne", libelle: "Conducteur de ligne", famille: "industrie", voisins: ["agent-production", "regleur", "agent-conditionnement"],
    termes: ["conducteur de ligne", "conductrice de ligne", "operateur de ligne", "operatrice de ligne", "pilote de ligne de production", "pilote de ligne de conditionnement", "conducteur de machine", "conductrice de machine", "operateur machine", "operatrice machine", "conducteur d'installation"] },
  { id: "regleur", libelle: "Régleur", famille: "industrie", voisins: ["operateur-ligne", "technicien-maintenance"],
    termes: ["regleur", "regleuse", "regleur sur machine", "operateur cn", "usineur", "tourneur", "fraiseur"] },
  { id: "agent-conditionnement", libelle: "Agent de conditionnement", famille: "industrie", voisins: ["agent-production", "operateur-agroalimentaire", "preparateur-commandes"],
    termes: ["agent de conditionnement", "agente de conditionnement", "conditionneur", "conditionneuse", "emballeur", "emballeuse", "operateur de conditionnement"] },
  { id: "operateur-agroalimentaire", libelle: "Opérateur agroalimentaire", famille: "industrie", voisins: ["agent-production", "agent-conditionnement", "desosseur"],
    termes: ["operateur agroalimentaire", "operatrice agroalimentaire", "ouvrier agroalimentaire", "ouvriere agroalimentaire", "agent agroalimentaire", "salaisonnier", "operateur en industrie agroalimentaire"] },
  { id: "desosseur", libelle: "Désosseur", famille: "industrie", voisins: ["operateur-agroalimentaire", "boucher"],
    termes: ["desosseur", "desosseuse", "pareur", "pareuse", "decoupeur de viande", "trancheur"] },
  { id: "soudeur", libelle: "Soudeur", famille: "industrie", voisins: ["chaudronnier", "metallier"],
    termes: ["soudeur", "soudeuse", "soudeur monteur", "soudeur tig", "soudeur mig", "soudeur mag"] },
  { id: "chaudronnier", libelle: "Chaudronnier", famille: "industrie", voisins: ["soudeur", "metallier", "tuyauteur"],
    termes: ["chaudronnier", "chaudronniere", "tolier", "toliere"] },
  { id: "tuyauteur", libelle: "Tuyauteur", famille: "industrie", voisins: ["chaudronnier", "soudeur", "plombier"], termes: ["tuyauteur", "tuyauteuse"] },
  { id: "metallier", libelle: "Métallier serrurier", famille: "industrie", voisins: ["soudeur", "chaudronnier"],
    termes: ["metallier", "serrurier", "serrurier metallier", "monteur de structures metalliques", "charpentier metallique"] },
  { id: "technicien-maintenance", libelle: "Technicien de maintenance", famille: "industrie", voisins: ["electromecanicien", "electricien", "mecanicien"],
    termes: ["technicien de maintenance", "technicienne de maintenance", "agent de maintenance", "mecanicien de maintenance", "technicien maintenance"] },
  { id: "electromecanicien", libelle: "Électromécanicien", famille: "industrie", voisins: ["technicien-maintenance", "electricien"],
    termes: ["electromecanicien", "electromecanicienne", "electrotechnicien"] },
  { id: "electricien", libelle: "Électricien", famille: "batiment", voisins: ["electromecanicien", "technicien-maintenance"],
    termes: ["electricien", "electricienne", "electricien batiment", "electricien industriel", "cableur", "cableuse"] },
  { id: "mecanicien", libelle: "Mécanicien", famille: "industrie", voisins: ["technicien-maintenance", "preparateur-vehicules"],
    termes: ["mecanicien", "mecanicienne", "mecanicien auto", "mecanicien automobile", "mecanicien poids lourds", "mecanicien engins"] },
  { id: "preparateur-vehicules", libelle: "Préparateur de véhicules", famille: "automobile", voisins: ["mecanicien", "agent-entretien"],
    termes: ["preparateur de vehicules", "preparateur vehicules", "preparateur automobile", "preparateur auto", "laveur de vehicules", "jockey automobile"] },
  // Bâtiment, travaux publics
  { id: "macon", libelle: "Maçon", famille: "batiment", voisins: ["coffreur", "manoeuvre-btp"],
    termes: ["macon", "maconne", "macon vrd", "macon finisseur", "compagnon macon"] },
  { id: "coffreur", libelle: "Coffreur bancheur", famille: "batiment", voisins: ["macon", "manoeuvre-btp"],
    termes: ["coffreur", "bancheur", "coffreur bancheur", "ferrailleur"] },
  { id: "manoeuvre-btp", libelle: "Manœuvre BTP", famille: "batiment", voisins: ["macon", "coffreur", "manutentionnaire"],
    termes: ["manoeuvre", "manoeuvre btp", "aide macon", "ouvrier du batiment", "ouvrier polyvalent du batiment", "aide de chantier", "ouvrier tp", "ouvrier travaux publics"] },
  { id: "plaquiste", libelle: "Plaquiste", famille: "batiment", voisins: ["peintre", "menuisier"],
    termes: ["plaquiste", "plaquiste jointeur", "jointeur", "platrier", "platriere", "staffeur"] },
  { id: "peintre", libelle: "Peintre en bâtiment", famille: "batiment", voisins: ["plaquiste"],
    termes: ["peintre en batiment", "peintre batiment", "peintre decorateur", "peintre", "solier", "facadier"] },
  { id: "plombier", libelle: "Plombier", famille: "batiment", voisins: ["chauffagiste", "tuyauteur"],
    termes: ["plombier", "plombiere", "plombier chauffagiste", "installateur sanitaire"] },
  { id: "chauffagiste", libelle: "Chauffagiste", famille: "batiment", voisins: ["plombier", "frigoriste"],
    termes: ["chauffagiste", "technicien chauffage", "climaticien"] },
  { id: "frigoriste", libelle: "Frigoriste", famille: "batiment", voisins: ["chauffagiste", "electricien"], termes: ["frigoriste", "technicien frigoriste"] },
  { id: "menuisier", libelle: "Menuisier", famille: "batiment", voisins: ["charpentier", "plaquiste"],
    termes: ["menuisier", "menuisiere", "menuisier poseur", "poseur de menuiseries", "ebeniste", "agenceur"] },
  { id: "charpentier", libelle: "Charpentier", famille: "batiment", voisins: ["menuisier", "couvreur"], termes: ["charpentier", "charpentier bois"] },
  { id: "couvreur", libelle: "Couvreur", famille: "batiment", voisins: ["charpentier", "zingueur"], termes: ["couvreur", "couvreur zingueur", "etancheur"] },
  { id: "zingueur", libelle: "Zingueur", famille: "batiment", voisins: ["couvreur"], termes: ["zingueur"] },
  { id: "conducteur-engins", libelle: "Conducteur d'engins de chantier", famille: "batiment", voisins: ["chauffeur-pl", "manoeuvre-btp"],
    termes: ["conducteur d'engins", "conductrice d'engins", "conducteur d'engins de chantier", "conducteur de pelle", "pelleteur", "grutier", "conducteur de tractopelle", "chauffeur d'engins"] },
  // Transport
  { id: "chauffeur-pl", libelle: "Chauffeur poids lourd", famille: "transport", voisins: ["chauffeur-livreur", "conducteur-engins"],
    termes: ["chauffeur poids lourd", "chauffeur pl", "chauffeur spl", "conducteur poids lourd", "conducteur routier", "chauffeur routier", "chauffeur super poids lourd", "conducteur spl"] },
  { id: "chauffeur-livreur", libelle: "Chauffeur livreur", famille: "transport", voisins: ["chauffeur-pl", "facteur", "preparateur-commandes"],
    termes: ["chauffeur livreur", "chauffeuse livreuse", "livreur", "livreuse", "coursier", "chauffeur vl"] },
  { id: "facteur", libelle: "Agent de distribution du courrier", famille: "transport", voisins: ["chauffeur-livreur"],
    termes: ["facteur", "factrice", "agent de distribution", "distributeur de courrier", "preposee", "prepose"] },
  // Services, santé, entretien
  { id: "agent-entretien", libelle: "Agent d'entretien", famille: "services", voisins: ["ash"],
    termes: ["agent d'entretien", "agente d'entretien", "agent de proprete", "agent de nettoyage", "technicien de surface", "agent de service", "femme de menage", "homme de menage"] },
  { id: "ash", libelle: "Agent de service hospitalier", famille: "sante", voisins: ["agent-entretien", "aide-soignant"],
    termes: ["agent de service hospitalier", "agente de service hospitalier", "agent hospitalier", "ash"] },
  { id: "aide-soignant", libelle: "Aide-soignant", famille: "sante", voisins: ["ash", "auxiliaire-vie"],
    termes: ["aide soignant", "aide soignante"] },
  { id: "auxiliaire-vie", libelle: "Auxiliaire de vie", famille: "sante", voisins: ["aide-soignant", "aide-domicile"],
    termes: ["auxiliaire de vie", "accompagnant educatif et social", "accompagnante educative et sociale"] },
  { id: "aide-domicile", libelle: "Aide à domicile", famille: "sante", voisins: ["auxiliaire-vie", "agent-entretien"],
    termes: ["aide a domicile", "aide menagere", "aide menager", "assistante de vie"] },
  // Hôtellerie, restauration, commerce
  { id: "cuisinier", libelle: "Cuisinier", famille: "restauration", voisins: ["commis-cuisine"],
    termes: ["cuisinier", "cuisiniere", "chef de partie", "second de cuisine", "chef de cuisine", "cuisinier en collectivite"] },
  { id: "commis-cuisine", libelle: "Commis de cuisine", famille: "restauration", voisins: ["cuisinier", "plongeur"],
    termes: ["commis de cuisine", "aide cuisinier", "aide cuisiniere", "employe de restauration", "employee de restauration"] },
  { id: "plongeur", libelle: "Plongeur", famille: "restauration", voisins: ["commis-cuisine", "agent-entretien"], termes: ["plongeur", "plongeuse"] },
  { id: "serveur", libelle: "Serveur", famille: "restauration", voisins: ["barman"], termes: ["serveur", "serveuse", "chef de rang", "commis de salle", "maitre d'hotel"] },
  { id: "barman", libelle: "Barman", famille: "restauration", voisins: ["serveur"], termes: ["barman", "barmaid", "barista"] },
  { id: "boucher", libelle: "Boucher", famille: "commerce", voisins: ["desosseur"], termes: ["boucher", "bouchere", "boucher charcutier", "charcutier"] },
  { id: "vendeur", libelle: "Vendeur", famille: "commerce", voisins: ["caissier", "employe-libre-service"],
    termes: ["vendeur", "vendeuse", "conseiller de vente", "conseillere de vente", "vendeur conseil", "vendeuse conseil"] },
  { id: "caissier", libelle: "Hôte de caisse", famille: "commerce", voisins: ["vendeur", "employe-libre-service"],
    termes: ["caissier", "caissiere", "hote de caisse", "hotesse de caisse", "employe de caisse"] },
  { id: "employe-libre-service", libelle: "Employé libre-service", famille: "commerce", voisins: ["caissier", "magasinier", "vendeur"],
    termes: ["employe libre service", "employee libre service", "employe de rayon", "employee de rayon", "employe commercial", "employee commerciale"] },
  // Bureau
  { id: "assistant-administratif", libelle: "Assistant administratif", famille: "bureau", voisins: ["secretaire", "agent-accueil", "comptable"],
    termes: ["assistant administratif", "assistante administrative", "employe administratif", "employee administrative", "agent administratif", "agente administrative", "gestionnaire administratif", "assistant de gestion", "assistante de gestion"] },
  { id: "secretaire", libelle: "Secrétaire", famille: "bureau", voisins: ["assistant-administratif", "agent-accueil"],
    termes: ["secretaire", "secretaire polyvalente", "secretaire polyvalent", "secretaire medicale", "secretaire comptable"] },
  { id: "agent-accueil", libelle: "Agent d'accueil", famille: "bureau", voisins: ["secretaire", "assistant-administratif"],
    termes: ["agent d'accueil", "agente d'accueil", "hote d'accueil", "hotesse d'accueil", "standardiste", "receptionniste"] },
  { id: "comptable", libelle: "Comptable", famille: "bureau", voisins: ["assistant-administratif"],
    termes: ["comptable", "aide comptable", "assistant comptable", "assistante comptable", "gestionnaire de paie"] },
  // Espaces verts, agriculture
  { id: "jardinier", libelle: "Jardinier paysagiste", famille: "espaces-verts", voisins: ["ouvrier-agricole", "manoeuvre-btp"],
    termes: ["jardinier", "jardiniere", "paysagiste", "jardinier paysagiste", "ouvrier paysagiste", "agent d'espaces verts", "elagueur"] },
  { id: "ouvrier-agricole", libelle: "Ouvrier agricole", famille: "agriculture", voisins: ["jardinier"],
    termes: ["ouvrier agricole", "ouvriere agricole", "saisonnier agricole", "vendangeur", "vendangeuse", "agent agricole", "ouvrier viticole"] },
];

const PAR_ID = new Map(METIERS.map((m) => [m.id, m]));

export function metierParId(id: string): Metier | undefined {
  return PAR_ID.get(id);
}

export interface MetierTrouve {
  id: string;
  libelle: string;
  /** Appellation trouvée dans le texte. */
  terme: string;
}

/** Mots séparés par un espace, pluriel simple retiré (« 2 caristes », « aides-soignants »). */
const enMots = (s: string) => " " + norm(s).replace(/[^a-z0-9']+/g, " ").replace(/([a-z]{3,})[sx](?= |$)/g, "$1").trim() + " ";

/**
 * Métiers cités dans un texte, dans l'ordre où ils apparaissent. L'appellation la plus longue
 * l'emporte (« conducteur de ligne » plutôt que « conducteur »). `glossaire` : appellations
 * propres à la société → identifiant de métier.
 */
export function metiersDansTexte(texte: string, glossaire: ReadonlyMap<string, string> = new Map()): MetierTrouve[] {
  const candidats: { id: string; terme: string }[] = [];
  for (const m of METIERS) for (const terme of m.termes) candidats.push({ id: m.id, terme });
  for (const [terme, id] of glossaire) if (PAR_ID.has(id)) candidats.push({ id, terme: norm(terme) });
  candidats.sort((a, b) => b.terme.length - a.terme.length);
  let reste = enMots(texte);
  const trouves = new Map<string, MetierTrouve & { pos: number }>();
  for (const c of candidats) {
    const p = enMots(c.terme);
    if (p.trim().length < 2) continue;
    const pos = reste.indexOf(p);
    if (pos >= 0) {
      const ex = trouves.get(c.id);
      if (!ex || pos < ex.pos) trouves.set(c.id, { id: c.id, libelle: PAR_ID.get(c.id)!.libelle, terme: c.terme, pos });
      reste = reste.split(p).join(" " + "_".repeat(Math.max(0, p.length - 2)) + " ");
    }
  }
  return [...trouves.values()].sort((a, b) => a.pos - b.pos).map(({ pos: _p, ...m }) => m);
}

/** Lien entre un métier demandé et un métier du candidat : identique, voisin, ou aucun. */
export function lienMetiers(demande: string, candidat: string): "identique" | "voisin" | "aucun" {
  if (demande === candidat) return "identique";
  const d = PAR_ID.get(demande);
  const c = PAR_ID.get(candidat);
  if (d?.voisins.includes(candidat) || c?.voisins.includes(demande)) return "voisin";
  return "aucun";
}

// ---------------------------------------------------------------------------
// Habilitations et permis
// ---------------------------------------------------------------------------

export interface Habilitation {
  id: string;
  libelle: string;
  /** Ligne du texte qui la prouve. */
  preuve: string;
}

const RE_CHARIOT_ETRANGER = /fork-?\s?lift (?:licen[cs]e|certificat\w+|ticket)|osha forklift|(?:carnet|certificado) de carretiller[oa]|certificado de empilhad\w+|(?:gabel)?staplerschein|patentino (?:del? )?(?:muletto|carrell\w+)|heftruck(?:certificaat|attest|bewijs)/;
const CAT_R489 = ["1a", "1b", "2a", "2b", "1", "2", "3", "4", "5", "6", "7"];

/** Habilitations trouvées dans un texte : CACES (R489, R486, R482, R490), SST, habilitations électriques, FIMO/FCO… */
export function habilitationsDansTexte(texte: string): Habilitation[] {
  const out = new Map<string, Habilitation>();
  const add = (id: string, libelle: string, preuve: string) => {
    if (!out.has(id)) out.set(id, { id, libelle, preuve: preuve.trim().slice(0, 120) });
  };
  for (const ligneBrute of String(texte ?? "").split(/\r?\n/)) {
    const l = norm(ligneBrute);
    if (!l || /perime|expire|a renouveler|a repasser|non valide|en cours d'obtention/.test(l)) continue; // pas valable aujourd'hui
    const reCaces = /caces/g;
    let m: RegExpExecArray | null;
    while ((m = reCaces.exec(l))) {
      const suite = l.slice(m.index + 5, m.index + 70).split(/[.;(]|caces/)[0] ?? "";
      const reco = suite.match(/r\s*-?\s*(4\d\d|3\d\d)/)?.[1] ?? "489";
      const corps = suite.replace(/r\s*-?\s*\d{3}/g, " ");
      if (reco === "486") {
        const cats = corps.match(/\b[abc]\b/g) ?? [];
        if (!cats.length) add("caces-r486", "CACES R486 (nacelles)", ligneBrute);
        for (const c of cats) add(`caces-r486-${c}`, `CACES R486 catégorie ${c.toUpperCase()} (nacelles)`, ligneBrute);
      } else if (reco === "482") {
        const cats = corps.match(/\b[a-g]\b/g) ?? [];
        if (!cats.length) add("caces-r482", "CACES R482 (engins de chantier)", ligneBrute);
        for (const c of cats) add(`caces-r482-${c}`, `CACES R482 catégorie ${c.toUpperCase()} (engins de chantier)`, ligneBrute);
      } else if (reco === "490") {
        add("caces-r490", "CACES R490 (grue auxiliaire)", ligneBrute);
      } else {
        for (const c of corps.replace(/\b\d+\s*(?:ans?|annees?|mois|semaines?|jours?|postes?|personnes?|h|x)\b.*/, " ").match(/\b([1-7][ab]?)\b/g) ?? []) if (CAT_R489.includes(c)) add(`caces-r489-${c}`, `CACES ${c.toUpperCase()} (chariots)`, ligneBrute);
      }
    }
    if (/\bsst\b|sauveteur secouriste/.test(l)) add("sst", "SST (sauveteur secouriste du travail)", ligneBrute);
    if (/habilitation|electri/.test(l)) {
      for (const c of l.match(/\b(b0|h0v?|bf|hf|b1v?|b2v?|bc|br|bs|be|h1v?|h2v?|hc)\b/g) ?? []) add(`hab-elec-${c}`, `Habilitation électrique ${c.toUpperCase()}`, ligneBrute);
    }
    if (/\bfimo\b/.test(l)) add("fimo", "FIMO (formation transport)", ligneBrute);
    if (/\bfco\b/.test(l)) add("fco", "FCO (formation transport)", ligneBrute);
    if (/\badr\b/.test(l) && /matiere|dangereu|transport|certificat/.test(l)) add("adr", "ADR (matières dangereuses)", ligneBrute);
    if (/haccp/.test(l)) add("haccp", "HACCP (hygiène alimentaire)", ligneBrute);
    if (/travail en hauteur|harnais/.test(l)) add("travail-hauteur", "Travail en hauteur", ligneBrute);
    // Certificat étranger de conduite de chariot : signalé, jamais compté comme un CACES.
    if (RE_CHARIOT_ETRANGER.test(l)) add("chariot-etranger", "Certificat cariste étranger", ligneBrute);
    if (/\baipr\b/.test(l)) add("aipr", "AIPR (travaux près des réseaux)", ligneBrute);
  }
  return [...out.values()];
}

/** Libellé lisible d'une habilitation à partir de son identifiant. */
export function libelleHabilitation(id: string): string {
  const h = habilitationsDansTexte(
    id.startsWith("caces-r489-") ? `CACES ${id.slice(11)}` :
    id.startsWith("caces-r486-") ? `CACES R486 ${id.slice(11)}` :
    id.startsWith("caces-r482-") ? `CACES R482 ${id.slice(11)}` :
    id.startsWith("hab-elec-") ? `habilitation électrique ${id.slice(9)}` : id,
  ).find((x) => x.id === id);
  return h?.libelle ?? id.toUpperCase();
}

export interface Permis {
  categorie: string;
  preuve: string;
}

/** Permis de conduire cités : « permis B », « permis B et C », « poids lourd », « SPL »… */
export function permisDansTexte(texte: string): Permis[] {
  const out = new Map<string, Permis>();
  for (const ligneBrute of String(texte ?? "").split(/\r?\n/)) {
    const l = norm(ligneBrute);
    const re = /permis\s*(?:de conduire\s*)?:?\s*((?:\b(?:am|a1|a2|a|b|be|c1e|c1|ce|c|d1|de|d)\b[\s,/et+-]*)+)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(l))) {
      for (const c of (m[1] ?? "").match(/\b(am|a1|a2|a|b|be|c1e|c1|ce|c|d1|de|d)\b/g) ?? []) {
        if (!out.has(c)) out.set(c, { categorie: c.toUpperCase(), preuve: ligneBrute.trim().slice(0, 120) });
      }
    }
    if (/super poids lourd|\bspl\b/.test(l)) { if (!out.has("ce")) out.set("ce", { categorie: "CE", preuve: ligneBrute.trim().slice(0, 120) }); }
    else if (/poids lourd|\bpl\b/.test(l) && /permis/.test(l) && !out.has("c")) out.set("c", { categorie: "C", preuve: ligneBrute.trim().slice(0, 120) });
  }
  return [...out.values()];
}
