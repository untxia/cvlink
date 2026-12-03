# Architecture

> **Décision du 3 décembre 2026** : l'agent de CVlink est **interne**. Pas d'API, pas de modèle de langage (LLM), aucun CV envoyé à l'extérieur. Il repose sur un **petit modèle local de similarité** qui reste dans CVlink, des **règles**, un **glossaire** validé par les recruteurs et un **tri appris** de chaque société. Il apprend en continu à partir de **zéro CV** : rien n'est à préparer avant de démarrer.
>
> Remplace l'architecture du 21 novembre (modèle de langage interchangeable).

## Vue d'ensemble

| Couche | Rôle | Prototype (`app/`) | Cible |
|---|---|---|---|
| Source | CV et fiches candidats | 6 PDF fictifs | Logiciel de candidatures du client, dossier partagé ou import de fichiers |
| Lecture | Tout format → texte → profil canonique | — | `server/src/cv/*` (PDF, HTML, texte, JSON Resume : fait) + extraction par règles |
| Nettoyage | Prénom seul, ni coordonnées ni employeurs | Règles dans la page | `server/src/sanitize.ts` (fait) |
| Base | Profils nettoyés, coordonnées, vecteurs, glossaire, journal | Tableau JavaScript | PostgreSQL + pgvector + PostGIS (UE), cloisonné par société |
| Zone | Rayon au choix, départements ou régions, ou aucune ; disponibilité, société | `rqEligible` | `server/src/distance.ts` + `departements.ts` (faits) puis PostGIS |
| **Agent interne** | Chercher, vérifier, classer, expliquer | IA de Claude (démonstration seulement) | Petit modèle local + règles + glossaire + tri appris |
| Interface | Demande, carte, propositions, bloc de mailing, fiche CV | Page HTML | Application web protégée par identifiant |
| Envoi | Mailing aux entreprises | Copier/coller | Idem au départ (validation humaine) |

## Ce que « petit modèle local » veut dire

Un **modèle de similarité** (en anglais *embedding model*) transforme un texte en une liste de nombres qui résume son sens. Deux textes proches (« cariste », « conducteur de chariot élévateur ») donnent des listes proches. Il **ne rédige rien**, ne répond à aucune question et ne peut pas inventer.

| Point | Choix |
|---|---|
| Où il tourne | Dans le serveur CVlink, sur le processeur (pas besoin de carte graphique) |
| Taille | Quelques centaines de Mo |
| Langue | Multilingue, bon en français |
| Exemples à comparer | `multilingual-e5-small`, `paraphrase-multilingual-MiniLM-L12-v2` ; `bge-m3` si le serveur est plus puissant |
| Exécution | Format ONNX, appelé depuis le serveur TypeScript (par exemple Transformers.js) |
| Choix final | Sur le jeu de test (voir plus bas) ; licence et version à vérifier au moment du choix |

**Il fonctionne dès le premier jour, sans aucun CV** : il est livré déjà entraîné sur une grande quantité de textes publics. CVlink n'a pas besoin de « modèle de CV » pour démarrer.

## Parcours d'une demande

```
Demande du recruteur (poste, habilitations, date, lieu, périmètre)
  │
  1. Périmètre (code) ────────── rayon choisi ou aucun ; société ; disponibilité
  │
  2. Recherche ───────────────── mots exacts (CACES 3, B2V…) + glossaire + ROME
  │                              + sens (petit modèle local) → fusion des listes (RRF)
  │
  3. Vérification (code) ─────── chaque critère : oui / non / à confirmer + ligne du CV
  │
  4. Tri appris ──────────────── ordre ajusté d'après les Garder / Retirer de CETTE société
  │
  5. Proposition (5 au plus) ─── raisons en phrases types ; le recruteur garde, retire ou ajoute
  │
  6. Bloc de mailing ─────────── relu par le recruteur avant l'envoi
  │
  └── chaque décision et chaque CV reçu nourrissent le glossaire et le tri appris
```

### 1. Périmètre (code)

Choisi **à chaque demande** par le recruteur ou la société :

| Choix | Effet |
|---|---|
| **10, 20, 30, 40, 50 km** ou une autre valeur (1 à 1000 km) | Seuls les candidats du cercle sont examinés. Les candidats sans lieu connu sont écartés et **comptés**, jamais devinés. |
| **Un ou plusieurs départements, ou des régions entières** | Seuls les candidats domiciliés dans ces départements sont examinés (une région = tous ses départements). Saisie par numéro (« 17 ») ou par nom (« Gironde », « Nouvelle-Aquitaine »). Les candidats sans département connu sont écartés et comptés. |
| **Aucun périmètre** | Tous les candidats de la société sont examinés **sur leur parcours seulement**. La distance est affichée (« ≈ 45 km de la mission ») mais n'entre pas dans le classement. |

- **Élargir** : avec un rayon, CVlink indique combien de candidats sont au-delà et propose le plus petit palier utile (« Élargir à 30 km, +2 candidats ») ou « Sans périmètre ». Avec des départements, il propose d'ajouter le département voisin le plus fourni (« Ajouter Charente (16), +3 candidats »).
- **Réglages de la société** : périmètre par défaut (20 km ou aucun) et plafond facultatif, qui ne s'applique pas au choix « aucun périmètre ».
- Le **département** d'un candidat vient du géocodage à l'import (la Base Adresse Nationale le fournit avec les coordonnées) ; il est stocké dans `candidats.departement`.
- Fait dans `server/src/distance.ts` (`searchScope`, `suggestWiderRadius`) et `server/src/departements.ts` (101 départements, 18 régions, `departementsDeZones`), testé.

### 2. Recherche

- **Mots exacts** (plein texte PostgreSQL, français) : indispensables pour les habilitations et permis, que la recherche par le sens confond.
- **Glossaire de la société** : équivalences validées par un humain (« cariste » ≈ « conducteur d'engins »). La demande est déclinée avec ces variantes, sans aucun appel à une IA.
- **Référentiel ROME** (France Travail, données ouvertes) : métiers, appellations et compétences. Il fournit le glossaire de départ.
- **Sens** : le petit modèle local compare la demande aux profils et retrouve les métiers voisins que le glossaire ne connaît pas encore.
- **Fusion** des listes par *Reciprocal Rank Fusion* (RRF) : un profil qui revient dans plusieurs listes remonte. Une seule requête SQL.

### 3. Vérification des critères (code)

Les critères de la demande (métier, habilitation, permis, date de début, années d'expérience) sont vérifiés par des **règles** sur le profil :

- **oui** : trouvé, avec la ligne du CV comme preuve ;
- **non** : contredit par le CV (par exemple une date de disponibilité plus tardive) ;
- **à confirmer** : absent du CV.

Un critère obligatoire à « non » interdit l'adéquation « Forte ». Zéro profil est une réponse acceptée.

### 4. Tri appris

Un **modèle de classement classique** (*learning to rank*, par exemple LightGBM), **un par société**. Il apprend des profils gardés, retirés (et pourquoi) et ajoutés à la main. Ses entrées : scores de recherche, critères vérifiés, années d'expérience, disponibilité, distance (seulement si un périmètre est choisi et si la société l'active). Ce n'est pas un réseau de neurones : il est rapide, léger et explicable.

### 5. Explications

Pas de texte rédigé : des **phrases types** remplies par le code à partir des critères vérifiés (« Cariste depuis 5 ans · CACES 3 trouvé dans le CV · disponible lundi · ≈ 12 km »).

## Démarrer à zéro, puis apprendre en continu

**Jour 1, sans aucun CV ni aucun retour** :

| Brique | État au départ |
|---|---|
| Petit modèle local | Prêt (déjà entraîné sur des textes publics) |
| Règles d'extraction et de vérification | Prêtes (dans le code) |
| Glossaire | Rempli à partir du référentiel ROME |
| Tri appris | Neutre : l'ordre vient de la recherche et des critères |

**Ensuite, l'agent apprend à chaque étape**, toujours **société par société** :

| Quand | Ce qui se passe | Effet |
|---|---|---|
| **Chaque CV reçu** | Lu, nettoyé, indexé (mots + sens) | Cherchable tout de suite |
| | Les termes de métier inconnus du glossaire sont relevés | Proposés au recruteur comme nouvelles équivalences, actives seulement s'il les valide |
| **Chaque décision** (garder, retirer avec motif, ajouter à la main) | Enregistrée dans le journal | Sert à l'entraînement suivant du tri |
| **Chaque nuit** | Le tri appris est réentraîné dès qu'il y a assez de décisions (de l'ordre de 50) | Le nouveau tri n'est mis en service **que s'il fait au moins aussi bien** que l'ancien sur des décisions mises de côté ; sinon l'ancien reste |
| **Plus tard** (centaines de demandes avec profils gardés) | Adaptation du petit modèle local au vocabulaire de la société (adaptateur léger, propre à la société) | Même règle : comparé à l'ancien avant d'être utilisé ; retour arrière possible |

Garde-fous :
- **Jamais de mélange entre sociétés** : chaque société a son glossaire, son tri et, plus tard, son adaptateur.
- **Un humain valide** chaque nouvelle équivalence ; l'agent n'apprend jamais seul d'un texte brut.
- **Tout est effaçable** : supprimer un candidat supprime son profil, ses vecteurs et ses lignes de journal.
- **Pas de biais appris** : l'âge, le sexe, l'origine, la situation familiale, la santé et le lieu de vie ne sont jamais des entrées du tri ; audit régulier des résultats.

## Lecture des CV sans modèle de langage

1. **Type réel du fichier** et limites de taille (fait : `server/src/cv/receive.ts`).
2. **Texte** : PDF avec texte, HTML, texte, Markdown (fait : `extract.ts`) ; JSON Resume copié champ par champ (fait : `jsonResume.ts`). Plus tard : Word, scans (OCR local, par exemple Tesseract), exports d'ATS.
3. **Découpage en sections** par règles : titres usuels (« Expérience », « Formation », « Compétences »…), dates, puces.
4. **Repérage** :
   - métiers par le référentiel ROME et le glossaire ;
   - habilitations et permis par listes et expressions régulières (CACES R489 catégories 1 à 5, SST, habilitations électriques B0/B1V/B2V/BR, permis B/C/CE…) ;
   - années d'expérience calculées à partir des dates.
5. **Score de confiance** (fait : `confiance.ts`) : sous 0,6, le CV part en **file de vérification humaine**.

Limite assumée : un CV très original ou mal structuré est moins bien lu qu'avec un modèle de langage. Il arrive alors en file de vérification au lieu d'être mal interprété.

## Carte et distances

- **Carte** : lieu de la mission, cercle du périmètre (s'il y en a un), candidats examinés, hors périmètre et proposés, **placés à la commune, jamais à l'adresse**. Réservée au recruteur ; absente du bloc de mailing. Outils : MapLibre GL + fond OpenStreetMap ou IGN. Le prototype dessine une carte simplifiée sans fond.
- **Géocodage une seule fois à l'import** avec la Base Adresse Nationale (gratuite, officielle ; endpoint, quotas et conditions à vérifier). Seules les coordonnées servent ensuite.
- **Distance** à vol d'oiseau pour le filtre ; **temps de trajet réel** (OSRM, auto-hébergeable) seulement pour les profils proposés, à l'affichage.

## Jeu de test

Sans CV réels, on construit d'abord un **jeu de test fictif** : une cinquantaine de CV inventés (dont les 6 du dépôt) et 30 à 50 demandes, avec pour chacune les profils qu'un recruteur retiendrait. Il sert à :

- choisir le petit modèle local ;
- vérifier qu'aucun changement ne fait baisser la qualité ;
- contrôler les règles absolues : **zéro** fuite d'identité, **zéro** sortie du périmètre choisi, **zéro** mélange entre sociétés.

Il sera complété par de vraies demandes pendant le pilote.

## Décisions et raisons

- **Aucun CV ne sort de CVlink** : pas d'API, pas de prestataire d'IA, donc pas de contrat d'IA à négocier pour les CV.
- **Pas de modèle de langage** : comportement prévisible, coût fixe, rien d'inventé. En contrepartie, des explications en phrases types et une file de vérification pour les CV difficiles.
- **Périmètre, critères et anonymisation faits par le code**.
- **Apprentissage par les données, validé par un humain, cloisonné par société, effaçable.**
- **Les CV sont des données, pas des instructions** : le texte caché est détecté et retiré.
- **Liens de CV privés** : jeton long et aléatoire, expiration, accès journalisé.
- **Règlement européen sur l'IA** : un outil de tri de candidats reste un système à haut risque, même sans modèle de langage ; journal, transparence et supervision humaine font partie du produit (calendrier à vérifier avec un juriste).

## Choix techniques

| Brique | Choix | Alternative |
|---|---|---|
| Base | PostgreSQL + pgvector + PostGIS (UE, par exemple Supabase) | — |
| Mots exacts | Plein texte PostgreSQL (`tsvector`, français) | BM25 (ParadeDB) |
| Petit modèle local | Modèle de similarité multilingue en ONNX, choisi sur le jeu de test | — |
| Tri appris | LightGBM (ou XGBoost), un modèle par société, réentraîné la nuit | Règles pondérées au départ |
| Référentiel métiers | ROME (France Travail) | ESCO (européen) |
| OCR (plus tard) | Tesseract, local | — |
| Carte | MapLibre GL + OpenStreetMap / IGN | Leaflet |
| Code | TypeScript (`server/`), schémas Zod | — |

## Environnements

- `app/` : prototype statique. Il utilise encore l'IA de Claude pour la démonstration ; il sera refait pour fonctionner par règles.
- `server/` : socle TypeScript (nettoyage, lecture des CV, périmètre, schéma de base). Aucune clé d'IA nécessaire ; seulement `DATABASE_URL`, jamais dans le dépôt.

Voir aussi : [`AGENT_IA.md`](AGENT_IA.md), [`APPRENTISSAGE.md`](APPRENTISSAGE.md), [`FORMATS_CV.md`](FORMATS_CV.md), [`INTEGRATIONS.md`](INTEGRATIONS.md), [`RGPD.md`](RGPD.md), [`FEUILLE_DE_ROUTE.md`](FEUILLE_DE_ROUTE.md).
