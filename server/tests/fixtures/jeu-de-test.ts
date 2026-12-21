/**
 * Jeu d'essai FICTIF de l'agent : CV inventés (aucune personne réelle) et demandes types,
 * avec les profils qu'un recruteur retiendrait. Sert à mesurer l'agent avant chaque changement,
 * en attendant de vrais CV.
 */

export const AUJOURDHUI = new Date("2026-12-15T12:00:00");

export const CVS: Record<string, string> = {
  julien: `Julien MARTIN
Cariste confirmé
julien.martin@exemple.fr — 06 11 22 33 44
EXPÉRIENCES PROFESSIONNELLES
2021 – aujourd'hui  Cariste, plateforme logistique
Réception, stockage en rack, préparation de commandes, inventaires tournants.
2018 – 2021  Magasinier
Gestion des entrées et sorties, étiquetage.
PERMIS ET HABILITATIONS
CACES R489 catégories 1, 3 et 5 — Permis B
Disponible immédiatement.`,

  ines: `Inès DURAND
Préparatrice de commandes
EXPÉRIENCES
03/2023 - 12/2026 Préparatrice de commandes
Prélèvement par scanner, emballage, 120 lignes par heure.
2022 - 2023 Employée polyvalente de stockage
Réassort, étiquetage.
CACES 1
Disponible sous une semaine.`,

  lea: `Léa ROBIN
Agent de production
EXPÉRIENCE
2023 – 2026 Opératrice de ligne
Conduite de ligne de conditionnement, contrôle des lots, HACCP.
2020 – 2023 Agent de production
Mise en palette, relevés de production.
COMPÉTENCES
Conditionnement agroalimentaire, Travail en 2x8, CACES 1 et 3
Disponible immédiatement`,

  karim: `Karim BENALI
Technicien de maintenance industrielle
EXPÉRIENCES
2019 - 2026 Technicien de maintenance
Dépannage de lignes automatisées, GMAO, maintenance préventive.
2015 - 2019 Électromécanicien
Câblage d'armoires, mise en service.
Habilitation électrique B2V BR
Disponible à partir du 05/01/2027`,

  thomas: `Thomas LEROY
Soudeur
EXPÉRIENCES PROFESSIONNELLES
2020 – 2026 Soudeur
Assemblage de cuves inox, soudures TIG.
2017 – 2020 Soudeur monteur
Montage de structures métalliques.
Disponible immédiatement`,

  sophie: `Sophie BERNARD
Assistante administrative
EXPÉRIENCES
2022 - 2026 Assistante administrative
Saisie des commandes, relances clients.
2020 - 2022 Secrétaire polyvalente
Courriers, agenda, accueil.
Disponible dans deux semaines, à partir du 04/01/2027`,

  marc: `Marc FAURE
Chauffeur poids lourd
EXPÉRIENCES
2016 – 2026 Chauffeur poids lourd
Livraisons régionales, chargement, hayon.
2012 – 2016 Chauffeur livreur
Tournées en VL.
Permis B, C et CE — FIMO, FCO
Disponible immédiatement`,

  nadia: `Nadia LOPEZ
Aide-soignante
EXPÉRIENCES
2018 - 2026 Aide soignante en EHPAD
Soins d'hygiène et de confort, aide aux repas.
2015 - 2018 Agent de service hospitalier
Bionettoyage des chambres.
Disponible immédiatement`,

  paul: `Paul GIRARD
Maçon
EXPÉRIENCES
2014 – 2026 Maçon
Construction de maisons individuelles, parpaings, coffrage.
CACES R482 catégorie A
Disponible immédiatement`,

  yanis: `Yanis MOREAU
Manœuvre BTP
EXPÉRIENCES
2023 - 2026 Aide maçon
Préparation du mortier, montage d'échafaudages.
Disponible immédiatement`,

  claire: `Claire PETIT
Cuisinière
EXPÉRIENCES
2015 – 2026 Cuisinière en collectivité
Préparation de 300 repas par jour, HACCP.
2012 – 2015 Commis de cuisine
Disponible immédiatement`,

  hugo: `Hugo GARCIA
Désosseur
EXPÉRIENCES
2019 - 2026 Désosseur
Désossage de jambons sur chaîne, parage.
2016 - 2019 Opérateur agroalimentaire
Conditionnement de salaisons.
Disponible immédiatement`,

  emma: `Emma ROUX
Hôtesse de caisse
EXPÉRIENCES
2020 – 2026 Hôtesse de caisse
Encaissement, accueil clients.
2018 – 2020 Employée de rayon
Mise en rayon, réassort.
Disponible immédiatement`,

  // CV volontairement pauvre : doit partir en vérification humaine
  flou: `Bonjour,
Je cherche du travail dans n'importe quel domaine, je suis motivé et ponctuel.
Merci.`,
};

export interface CasDeTest {
  nom: string;
  demande: string;
  /** Doivent tous figurer parmi les propositions. */
  attendus: string[];
  /** Ne doivent pas figurer parmi les propositions. */
  exclus: string[];
  /** Le premier proposé doit être celui-ci (si précisé). */
  premier?: string;
}

export const CAS: CasDeTest[] = [
  { nom: "cariste CACES 3", demande: "Cariste CACES 3 pour 3 semaines, début lundi", attendus: ["julien"], exclus: ["sophie", "nadia", "claire", "marc"], premier: "julien" },
  { nom: "préparateur de commandes", demande: "Préparateur de commandes, cadence soutenue, dès que possible", attendus: ["ines"], exclus: ["sophie", "karim", "nadia"], premier: "ines" },
  { nom: "agent de production", demande: "Agent de production en agroalimentaire, travail en 2x8", attendus: ["lea"], exclus: ["sophie", "marc", "nadia"], premier: "lea" },
  { nom: "maintenance habilitation", demande: "Technicien de maintenance avec habilitation électrique B2V", attendus: ["karim"], exclus: ["julien", "sophie", "claire"], premier: "karim" },
  { nom: "soudeur TIG", demande: "Soudeur TIG inox, 3 ans d'expérience minimum", attendus: ["thomas"], exclus: ["sophie", "nadia", "julien"], premier: "thomas" },
  { nom: "chauffeur SPL", demande: "Chauffeur poids lourd, permis CE et FIMO", attendus: ["marc"], exclus: ["sophie", "nadia", "lea"], premier: "marc" },
  { nom: "aide-soignant", demande: "Aide-soignante en EHPAD, nuit", attendus: ["nadia"], exclus: ["julien", "marc", "thomas"], premier: "nadia" },
  { nom: "maçon", demande: "Maçon pour chantier de maisons individuelles", attendus: ["paul"], exclus: ["sophie", "nadia", "emma"], premier: "paul" },
  { nom: "manœuvre BTP (voisin maçon)", demande: "Manœuvre BTP pour chantier", attendus: ["yanis", "paul"], exclus: ["sophie", "nadia"], premier: "yanis" },
  { nom: "cuisinier", demande: "Cuisinier en restauration collective", attendus: ["claire"], exclus: ["julien", "marc"], premier: "claire" },
  { nom: "désosseur", demande: "Désosseur pour chaîne de jambons", attendus: ["hugo"], exclus: ["sophie", "claire", "nadia"], premier: "hugo" },
  { nom: "magasinier (voisins logistique)", demande: "Magasinier", attendus: ["julien", "ines"], exclus: ["sophie", "nadia", "claire"] },
  { nom: "secrétaire", demande: "Secrétaire polyvalente, début le 10/01/2027", attendus: ["sophie"], exclus: ["julien", "marc"], premier: "sophie" },
  { nom: "caissier", demande: "Hôte de caisse pour les fêtes", attendus: ["emma"], exclus: ["karim", "thomas"], premier: "emma" },
];
