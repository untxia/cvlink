# Journal des modifications

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/). Versionnage : [SemVer](https://semver.org/lang/fr/).

## [Non publié] — Réglages, couleurs, accessibilité, verrou des comptes

- Rubrique Réglages (`app/reglages.js`) : apparence, accessibilité, recherche, mail, agent ; gardés dans le navigateur.
- `app/couleurs.css`, produit par `server/scripts/generer-couleurs.mjs` : 5 palettes, jour et nuit, contrastes vérifiés.
- Accessibilité : `docs/ACCESSIBILITE.md`.
- Comptes fermés : `app/espace.html` suit `comptesActifs` ; verrou en base (migration `verrou_inscriptions`).
- Corrigé : un besoin d'un seul mot court (« Cariste ») était refusé sur la page. 250 tests.

## [Non publié] — Comparer et connexion

- Comparaison de profils, avec avis de l'agent : `comparer()` et `tests/comparaison.test.ts`.
- `app/connexion.html` et `app/config.js` : comptes prêts, désactivés (`docs/COMPTES.md`).

## [Non publié] — Espace société : import, scans, boîte mail

- `app/espace.html` : connexion, création de la société, import de fichiers ou d'un dossier, validation des fiches, recherche, boîte mail.
- Fonction `api` (`server/src/api/`, en ligne sur Supabase) : import, scans, réception des mails (message brut ou format Brevo), recherche, nettoyage.
- Lecture de Word (`.docx`), OpenDocument (`.odt`), mails enregistrés (`.eml`), scans et photos (OCR dans le navigateur, `app/ocr.js`).
- Base : `imports`, `profils_agent`, `receptions`, `fichiers_a_supprimer` ; enregistrement en une seule opération, doublons, mise à jour d'un même candidat, limite de 500 CV à l'essai, effacement de nuit.
- 25 tests de plus (243 au total).

## [Non publié] — Style Relief

- Page refaite : navigation par rubriques, grande carte inclinée, repères en 3D, sonde de recherche, paquet de profils à garder ou retirer, envol vers le mail, chaîne d'apprentissage. Thème sombre et mouvement réduit gérés.
- L'agent apprend quand tous les profils d'une demande sont décidés, au passage au mail ou à la copie.
- Base installée sur Supabase (région `eu-west-3`) ; migrations renommées selon les versions en ligne.

## [Non publié] — Monde entier

- `supabase/migrations/` remplace `server/db/schema.sql` : comptes, rôles, invitations, 250 pays, RLS, liens privés, stockage des CV, recherche par rayon, pays ou subdivision ; `tests/base.test.ts` (PGlite).
- `server/src/agent/langues.ts` : détection et lecture de six langues étrangères ; les textes libres étrangers ne sont jamais affichés dans la fiche.
- Page : carte MapLibre + OpenFreeMap, villes GeoNames (`app/lieux.js`), petites communes via Photon, position, zone « pays », six candidats fictifs hors de France. Le schéma simplifié reste affiché si la carte ne charge pas.
- Corrigé : pluriels des métiers non reconnus. 218 tests.

## [Non publié] — Agent interne par règles

- `server/src/agent/` : 55 métiers et leurs voisins, CACES, habilitations, permis ; lecture des CV et des demandes ; fiche anonyme ; propositions avec critères prouvés ; tri appris (réentraîné à partir de 30 décisions, adopté seulement s'il fait au moins aussi bien).
- Page : l'agent remplace l'IA de Claude ; fonctionne en ligne et hors ligne.
- Tests : jeu d'essai de 14 demandes, 1000 CV français fictifs générés avec pièges de confidentialité ; 171 tests.
- Corrigé grâce aux tests : nom de famille pris pour le prénom (« MARTIN Sophie »), employeurs et personnes laissés dans les missions, CACES périmé compté, expérience gonflée d'un an.
- Tests automatiques sur GitHub ; `CLAUDE.md` ; `docs/BIBLIOTHEQUES_CV.md`.

## [Non publié] — Recherche par département ou région

- Prototype : zone de recherche « Département ou région… » (un ou plusieurs départements, régions entières), saisie par numéro ou par nom, suggestion d'ajouter le département voisin le plus fourni.
- Serveur : `src/departements.ts` (101 départements, 18 régions, `departementsDeZones`), recherche par départements dans `searchScope`, colonne `candidats.departement` ; 118 tests.
- Version en ligne via GitHub Pages (`index.html` à la racine).

## [Non publié] — Agent interne avec petit modèle local

- Architecture réécrite : agent interne sans API ni modèle de langage ; petit modèle local de similarité (ONNX, sur processeur) ; lecture des CV par règles ; vérification des critères par le code ; explications en phrases types ; tri appris par société.
- Apprentissage continu à partir de zéro CV : indexation immédiate de chaque CV, nouveaux termes proposés au glossaire, tri réentraîné la nuit et mis en service seulement s'il fait au moins aussi bien.
- `docs/AGENT_IA.md`, `FORMATS_CV.md`, `APPRENTISSAGE.md`, `RGPD.md`, `FEUILLE_DE_ROUTE.md`, `server/README.md` alignés ; `server/.env.example` sans clé d'IA.
- README en français et en anglais ; carnet de bord en français (`CARNET_DE_BORD.md`) et en anglais (`LOGBOOK.md`).

## [Non publié] — Périmètre au choix et carte

- Prototype : périmètre choisi par le recruteur à chaque demande (10, 20, 30, 40, 50 km, autre valeur, ou aucun périmètre) ; plus de plafond à 20 km.
- Sans périmètre : tous les candidats sont examinés sur leur parcours ; la distance est seulement affichée.
- Avec périmètre : nombre de candidats au-delà et bouton « Élargir à N km » ou « Sans périmètre ».
- Distance au lieu de la mission affichée sur chaque profil proposé (jamais envoyée à l'IA).
- Carte simplifiée : mission, cercle du périmètre, candidats examinés, hors périmètre et proposés, au niveau de la commune.
- Serveur : `searchScope` et `suggestWiderRadius` (rayon facultatif, plafond facultatif par société), 13 tests de plus ; schéma : `rayon_defaut_km` et `rayon_max_km` facultatifs.
- Architecture : abandon de Grok pour un modèle interchangeable ; recherche hybride + variantes du glossaire (RAG Fusion léger) + reranker + tri appris par société.

## [Non publié] — Apprentissage par société (démo)

- Boutons Garder / Retirer sur chaque profil proposé, avec motif structuré (métier, habilitation, disponibilité, expérience, autre).
- Critères vérifiés par profil : Oui / Non / À confirmer, avec la phrase du CV comme preuve.
- Journal d'apprentissage visible (proposés, gardés, retirés, ajoutés à la main) et taux de profils gardés.
- Glossaire des métiers : équivalences ajoutées à la main ou proposées par l'agent puis validées par un humain ; réinjectées dans les demandes suivantes.

## [Non publié]

### Ajouté
- Section « Apprendre de chaque CV reçu » dans `docs/APPRENTISSAGE.md`.
- `docs/APPRENTISSAGE.md` : apprentissage par société (base, glossaire, fiches clients, journal d'événements), étanchéité, biais, mesure.
- Choix techniques recommandés et déroulé de l'agent dans `docs/ARCHITECTURE.md`.
- `docs/FORMATS_CV.md` : lecture de tous les formats de CV (PDF, scans, Word, HTML, CV interactifs, exports d'ATS), profil canonique, sécurité à l'entrée.

### Modifié
- CVlink devient un produit indépendant destiné aux sociétés RH, cabinets de recrutement et agences d'emploi.
- Nouvelle identité visuelle (charte v2.0) : tuile indigo, « CV » indigo, « LINK » turquoise.
- Textes et documentation rendus génériques (plus de référence à un client ou un logiciel précis).
- Guide des intégrations (`docs/INTEGRATIONS.md`) à la place des questions propres à un logiciel.

## [0.1.0] — 2026-10-26

Premier dépôt : prototype de démonstration avec CV fictifs.

### Ajouté
- Page autonome `app/index.html` : liste de candidats, recherche, filtre par poste, bloc de mailing (Poste · Candidat · Profil · Disponibilité) copiable dans Outlook.
- Fiche CV résumée au clic sur un prénom : prénom seul, sans coordonnées ni employeurs.
- 6 CV fictifs en PDF (`app/cv/`), noms de fichiers opaques.
- Assistant IA « préparer un candidat » : fiche anonymisée depuis un CV brut, détection de numéros et d'e-mails oubliés.
- Assistant IA « demande de recruteur » : sélection de 5 profils au plus, rayon de 20 km maximum calculé par le code.
- Identité visuelle : logo 3D (icône flottante animée), jetons de design, charte graphique.
- Documentation : architecture, assistant IA, RGPD, intégrations, feuille de route.
