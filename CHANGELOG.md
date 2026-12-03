# Journal des modifications

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/). Versionnage : [SemVer](https://semver.org/lang/fr/).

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
