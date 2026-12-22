<p align="center">
  <img src="assets/logo.png" alt="CVlink" width="420">
</p>

<p align="center"><strong>Le bon profil, au bon endroit.</strong><br>
Le logiciel qui transforme une base de CV en propositions de candidats prêtes à envoyer, préparées par un agent interne qui apprend en continu et validées par un recruteur.</p>

<p align="center"><a href="https://untxia.github.io/cvlink/"><strong>▶ Essayer CVlink en ligne</strong></a></p>

<p align="center"><strong>Français</strong> · <a href="README.en.md">English</a> · <a href="CARNET_DE_BORD.md">Carnet de bord</a></p>

---

## Pour qui

Les **sociétés RH**, **cabinets de recrutement**, **agences d'emploi** et **services RH** d'entreprises qui présentent régulièrement des candidats à des clients ou à des managers.

## Le problème

Présenter des candidats prend du temps et se fait mal :

- les CV sont dans un logiciel ou sur un disque, les mails de présentation sont écrits à la main ;
- les liens vers les CV ne fonctionnent que sur le poste de celui qui envoie ;
- chaque CV contient des informations qui ne doivent pas partir chez le client (nom de famille, adresse, téléphone, anciens employeurs) ;
- trouver, parmi des centaines de CV, les bons profils **pour le poste et près du lieu de la mission** relève de la recherche manuelle.

## La solution

1. Le recruteur saisit la **demande d'un client** : poste, lieu de la mission, disponibilité.
2. Il choisit la **zone de recherche** : un rayon (10, 20, 30, 40, 50 km ou une autre valeur), un ou plusieurs **départements**, une **région** entière, ou **aucune zone**. Le filtre est calculé par le code, jamais par l'agent.
3. L'**agent interne** retrouve et classe les profils qui conviennent : même métier, ou compétences qui permettent de tenir le poste. Chaque critère est noté *oui / non / à confirmer*, avec la ligne du CV qui le prouve.
4. Le recruteur **garde ou retire** chaque profil (avec un motif) ; CVlink **apprend** de ces choix, société par société.
5. Il copie le **bloc de mailing** dans sa messagerie. Chaque prénom ouvre une **fiche CV résumée** : ce que la personne a fait, pas qui elle est ni où elle a travaillé.

### Règles d'affichage (non négociables)

- **Prénom seul** : jamais de nom de famille.
- **Pas de téléphone, d'adresse, d'e-mail ni de date de naissance.**
- **Pas de nom d'employeur** : on garde les postes, missions et habilitations, pas les entreprises.
- Aucune information sans rapport avec le poste (âge, situation familiale, santé, origine…).
- **Un humain relit toujours** avant l'envoi.

## L'agent : interne, sans API, sans modèle de langage

*Décisions du 21 novembre et du 3 décembre 2026.* CVlink n'envoie aucun CV à un service extérieur et n'utilise pas de modèle de langage (LLM). L'agent repose sur la partie **recherche** du RAG :

- **lecture des CV** par le code (PDF, HTML, texte, JSON Resume) et repérage des métiers, habilitations (CACES, permis…) et années d'expérience avec des règles et le **référentiel ROME** de France Travail ;
- **recherche** par mots exacts, synonymes du **glossaire** de la société, et par le sens grâce à un **petit modèle local de similarité** qui reste dans CVlink (sans API ; il ne rédige rien) ;
- **vérification des critères par le code**, avec la preuve tirée du CV ;
- **explications** sous forme de phrases types (« Cariste depuis 5 ans · CACES 3 trouvé dans le CV ») ;
- **apprentissage** : les choix Garder / Retirer entraînent un petit modèle de tri propre à chaque société, et chaque équivalence validée par un humain enrichit le glossaire.

**Il démarre à zéro** : aucun CV ni aucun modèle de CV n'est nécessaire. Le petit modèle local est livré déjà entraîné sur des textes publics, le glossaire part du référentiel ROME, et le tri appris est neutre au départ. Ensuite, chaque CV reçu et chaque décision du recruteur l'améliorent, société par société. Détail dans [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

> Une **première version par règles** de l'agent tourne déjà dans la page de démonstration, sans aucune IA extérieure. Le petit modèle local viendra la compléter.

## État du projet

**Prototype de démonstration** avec 6 CV **fictifs** et **socle serveur** en TypeScript. Aucune donnée réelle, aucune connexion à un logiciel de gestion.

| Fonction | État |
|---|---|
| Liste de candidats, recherche, filtre par poste | Prototype |
| Bloc de mailing copiable dans une messagerie (tableau HTML) | Prototype |
| Fiche CV résumée au clic sur un prénom | Prototype |
| Réponse à une demande : zone au choix (rayon de 10 à 50 km ou autre, départements, régions, ou aucune), carte, élargissement proposé | Prototype |
| Apprentissage par société : Garder / Retirer avec motif, critères prouvés, glossaire validé, journal | Prototype (mémorisé dans le navigateur) |
| Nettoyage des CV, lecture PDF / HTML / texte / JSON Resume, zone (rayon, départements, régions), schéma de base | Fait — [`server/`](server/README.md), 171 tests |
| Agent interne par règles : lecture de CV, fiche anonyme, propositions prouvées, tri appris | Fait — [`server/src/agent/`](server/src/agent/), intégré à la page |
| Petit modèle local de similarité, import complet du ROME | À faire |
| Espace société : compte, import d'un dossier de CV, fiches à valider, recherche | Prêt, fermé pour l'instant (comptes bloqués) — [`docs/COMPTES.md`](docs/COMPTES.md) |
| Lecture de Word, OpenDocument, mails enregistrés, scans et photos | Fait |
| Boîte mail : adresse de réception par société | Codé et essayé, attend un domaine et une clé Brevo |
| CV interactifs, exports d'ATS | À faire — voir [formats](docs/FORMATS_CV.md) |
| Import depuis un logiciel de gestion (fichiers, export, API) | À faire — voir [intégrations](docs/INTEGRATIONS.md) |
| Carte du monde, recherche d'une ville dans tous les pays | Prototype |
| CV en anglais, espagnol, portugais, allemand, italien, néerlandais | Prototype |
| Base de données multi-sociétés | Installée et testée |
| Comparer plusieurs candidats, avec l'avis de l'agent | Prototype |
| Écran de connexion au style de la page | Prêt, désactivé |
| Réglages, mode jour et nuit, cinq palettes | En service |
| Accessibilité (clavier, lecteur d'écran, texte agrandi, contraste) | En service, audit humain à faire — [`docs/ACCESSIBILITE.md`](docs/ACCESSIBILITE.md) |
| Position des candidats, à la commune (France) | Fait |
| Liens de fiches privés dans le mailing | Prêts dans la base, page à faire |
| Validation RGPD | À faire avant toute donnée réelle |

Détail dans la [feuille de route](docs/FEUILLE_DE_ROUTE.md) et l'historique dans le [carnet de bord](CARNET_DE_BORD.md).

## Essayer

**En ligne** : [untxia.github.io/cvlink](https://untxia.github.io/cvlink/) (CV fictifs uniquement). L'agent y fonctionne, entièrement dans le navigateur.

**Sur son ordinateur** : ouvrir [`app/index.html`](app/index.html) dans un navigateur. La liste, la recherche, le bloc de mailing, la copie, la fiche CV, le périmètre et la carte fonctionnent hors ligne (seules les polices Google nécessitent Internet).

```bash
cd app && python3 -m http.server 8080
# puis http://localhost:8080
```

**Serveur** (tests du socle) :

```bash
cd server
npm install
npm test
```

## Structure du dépôt

```
cvlink/
├── app/                      Prototype (page HTML autonome)
│   ├── index.html
│   └── cv/                   6 CV fictifs en PDF (noms de fichiers opaques)
├── server/                   Socle TypeScript : nettoyage, lecture des CV, périmètre, schéma SQL, tests
├── assets/                   Logo, icône, jetons de design (tokens.css)
├── docs/
│   ├── CHARTE_GRAPHIQUE.md   Identité visuelle
│   ├── ARCHITECTURE.md       Cible technique et flux de données
│   ├── AGENT_IA.md           Rôle et règles de l'agent
│   ├── RGPD.md               Données personnelles, risques, mesures
│   ├── APPRENTISSAGE.md      Comment CVlink s'améliore, société par société
│   ├── FORMATS_CV.md         Lire tous les formats de CV
│   ├── INTEGRATIONS.md       Brancher CVlink aux logiciels de candidatures
│   └── FEUILLE_DE_ROUTE.md   Étapes
├── skills/                   Règles réutilisables de préparation des fiches
├── .github/                  Modèles d'issue et de pull request
├── README.md  README.en.md   Présentation (français, anglais)
├── CARNET_DE_BORD.md  LOGBOOK.md   Historique et décisions (français, anglais)
└── CHANGELOG.md  CONTRIBUTING.md  SECURITY.md  LICENSE
```

## Architecture cible (résumé)

```
Source des CV (logiciel de candidatures, dossier, import de fichiers)
   │  import planifié ou connecteur
   ▼
Lecture + nettoyage (code) → profil canonique, coordonnées géocodées, base hébergée en UE
   │
   ├─ périmètre au choix (rayon ou aucun), disponibilité, organisation   ← code
   ▼
Agent interne : recherche (mots + glossaire + ROME + petit modèle local) → vérification des critères → tri appris
   │  5 profils au plus, avec preuves et raisons
   ▼
Recruteur : garde / retire, copie le bloc  →  envoi depuis sa messagerie
   │
   └─ chaque décision nourrit le glossaire et le tri appris
```

Principe : **le code fait les contrôles stricts** (périmètre, anonymisation, droits d'accès) ; **l'agent cherche et classe** à partir de fiches déjà nettoyées ; **le recruteur décide**. Détail dans [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Données et confidentialité

Les CV réels sont des données personnelles. **Aucun CV réel ne doit entrer dans ce dépôt** (voir `.gitignore`). Lire [`docs/RGPD.md`](docs/RGPD.md) avant de brancher la moindre donnée.

## Contribuer

Voir [`CONTRIBUTING.md`](CONTRIBUTING.md). Pour signaler un problème de sécurité ou de données : [`SECURITY.md`](SECURITY.md).

## Licence

Projet propriétaire, tous droits réservés — voir [`LICENSE`](LICENSE).

## Auteur

Christophe Datcharry · [@untxia](https://github.com/untxia)
