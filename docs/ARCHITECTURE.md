# Architecture

> Mise à jour du 21 novembre 2026 : abandon de Grok au profit d'un modèle de langage **interchangeable** ; recherche **hybride** avec variantes du glossaire (RAG Fusion léger), **reranker** et **tri appris** des retours des recruteurs ; **périmètre au choix** (un rayon en km ou aucun) et **carte**.

## Vue d'ensemble

| Couche | Rôle | Prototype (`app/`) | Cible |
|---|---|---|---|
| Source | CV et fiches candidats | 6 PDF fictifs | Logiciel de candidatures du client, dossier partagé ou import de fichiers |
| Import | Lire tout format, nettoyer, géocoder, vectoriser | — | `server/src/cv/*` (lecture PDF, HTML, texte, JSON Resume : fait), géocodage et vecteurs : à faire |
| Base | Candidats, profils nettoyés, coordonnées, vecteurs, journal | Tableau JavaScript | PostgreSQL + pgvector + PostGIS (UE), cloisonné par organisation (`server/db/schema.sql`) |
| Périmètre | Rayon au choix ou aucun, disponibilité, organisation | `rqEligible` | `server/src/distance.ts` (fait) puis requête PostGIS |
| Recherche | Hybride (mots + sens) + variantes du glossaire + reranker + tri appris | — (l'IA reçoit tous les candidats du périmètre) | Service de recherche |
| Assistant IA | Vérifier les critères, expliquer, proposer 5 profils au plus | `claude.use("sample")` | **Modèle interchangeable** appelé par le serveur |
| Apprentissage | Retours Garder/Retirer, glossaire validé, journal | Navigateur (`localStorage`) | Tables par organisation (voir [`APPRENTISSAGE.md`](APPRENTISSAGE.md)) |
| Interface | Demande, carte, propositions, bloc de mailing, fiche CV | Page HTML | Application web protégée par identifiant |
| Envoi | Mailing aux entreprises | Copier/coller vers la messagerie | Idem au départ (validation humaine), envoi intégré plus tard |

## Parcours d'une demande

```
Demande du recruteur (poste, lieu de la mission, périmètre)
  │
  1. Périmètre (code) ─────────── rayon choisi ou aucun ; organisation ; disponibilité
  │
  2. Recherche hybride ────────── mots exacts (CACES 3, B2V…) + sens (métiers voisins)
  │      + variantes du glossaire validé (RAG Fusion léger), fusion des listes (RRF)
  │
  3. Reranker ─────────────────── relit les ~20 meilleurs avec la demande et les réordonne
  │
  4. Tri appris ───────────────── ajuste l'ordre d'après les Garder / Retirer de CETTE société
  │
  5. Vérification par l'IA ────── chaque critère : oui / non / à confirmer + phrase du CV
  │
  6. Proposition (5 au plus) ──── le recruteur garde, retire (avec motif) ou ajoute à la main
  │
  7. Bloc de mailing ──────────── relu par le recruteur avant l'envoi
  │
  └── chaque décision alimente le journal, le glossaire et le tri appris (étapes 2 et 4)
```

### 1. Périmètre (code, jamais l'IA)

Le recruteur ou la société choisit, **à chaque demande** :

| Choix | Effet |
|---|---|
| **10, 20, 30, 40 ou 50 km** (ou une autre valeur, 1 à 1000 km) | Seuls les candidats domiciliés dans le cercle sont examinés. Les candidats sans lieu connu sont écartés et **comptés** (« 2 sans lieu connu »), jamais devinés. |
| **Aucun périmètre** | Tous les candidats de la société sont examinés, **sur leur parcours seulement** (métier, compétences, expériences, habilitations, disponibilité). La distance est calculée pour être **affichée** (« ≈ 45 km de la mission ») mais n'entre pas dans le classement. Les candidats sans lieu connu sont examinés aussi. |

- **Élargir** : avec un rayon, CVlink indique combien de candidats sont au-delà et propose le plus petit palier qui en fait entrer (« Élargir à 30 km, +2 candidats ») ou « Sans périmètre ». Rien n'est élargi sans le recruteur.
- **Réglages de la société** : un périmètre par défaut (20 km, ou aucun) et, si elle le souhaite, un **plafond** pour cadrer ses équipes. Le plafond ne s'applique pas au choix « aucun périmètre ».
- **Le rayon n'est pas un critère de l'IA** : elle ne reçoit ni adresse, ni coordonnées, ni distance. Une IA peut se tromper ou être influencée par le texte d'un CV ; le code, non.
- Implémentation : `server/src/distance.ts` (`searchScope`, `suggestWiderRadius`), testée ; en production, la même règle en SQL avec PostGIS.

### 2. Recherche hybride + variantes du glossaire

- **Mots-clés** (plein texte PostgreSQL) : indispensables pour les termes exacts (CACES 3, habilitation B2V, permis C) que la recherche par le sens confond.
- **Sens** (vecteurs pgvector, modèle d'embeddings multilingue auto-hébergé, par exemple BGE-M3) : retrouve les métiers voisins et les compétences transférables.
- **Variantes** : la demande est déclinée avec les équivalences **validées par un humain** du glossaire de la société (« cariste » → « conducteur d'engins », « magasinier CACES »), complété au départ par le **référentiel ROME** de France Travail (données ouvertes). C'est le principe de *RAG Fusion*, sans appel supplémentaire à l'IA : gratuit, rapide et contrôlé.
- **Fusion** des listes par *Reciprocal Rank Fusion* (RRF) : un profil qui revient dans plusieurs recherches remonte. Une seule requête SQL.

### 3. Reranker

Un petit modèle (*cross-encoder*, par exemple bge-reranker, auto-hébergé) relit la demande avec chacun des ~20 meilleurs profils et les réordonne. C'est l'étape qui améliore le plus la précision, pour un coût faible.

### 4. Tri appris (ce qui « apprend tout seul »)

Un modèle de classement classique (*learning to rank*, par exemple gradient boosting), **un par société**, appris sur ses décisions : profils gardés, retirés (et pourquoi), ajoutés à la main. Il réajuste l'ordre de l'étape 3. Il progresse dès quelques dizaines de décisions, se réentraîne la nuit et reste explicable. Avant d'avoir assez de données, il est neutre.

Sans périmètre, la distance n'est pas une variable de ce modèle. Avec un périmètre, la société peut activer un léger bonus de proximité (désactivé par défaut).

### 5. Vérification par l'IA

Le modèle de langage reçoit les fiches **déjà nettoyées** (prénom seul, ni coordonnées ni employeurs) et la demande. Il renvoie, en JSON strict validé par le code (Zod) : 5 profils au plus, l'adéquation (Forte / Possible), une raison courte et, pour chaque critère, **oui / non / à confirmer avec la phrase du CV qui le prouve**. Un critère obligatoire à « non » interdit « Forte ». Zéro profil est une réponse acceptée.

## Modèle de langage : interchangeable

Grok n'est plus retenu. Le modèle est appelé derrière **une seule interface** (`demande + fiches → JSON validé`) pour pouvoir en changer sans toucher au reste. Deux voies, à départager sur le **jeu de test** (30 à 50 demandes avec les profils que des recruteurs auraient retenus) :

| Voie | Pour | Contre |
|---|---|---|
| **Auto-hébergé** (Mistral, Qwen, Llama… via vLLM ou Ollama) | Aucun CV ne sort ; pas de dépendance ; coût fixe | Serveur avec carte graphique ; raisonne moins bien sur les CV ambigus |
| **Fournisseur sous contrat**, hébergé en UE | Meilleure qualité ; rien à maintenir | Contrat de traitement (DPA), pas d'entraînement sur les données, lieu de traitement à vérifier |

Option mixte : un petit modèle local transforme les CV en profils, un modèle plus fort vérifie les critères. Le **ré-entraînement du modèle de langage** (*fine-tuning*) n'est pas prévu au départ : il demande des centaines de décisions validées et risque de mélanger les sociétés ou de figer des biais.

## Carte

- **Interface** : lieu de la mission, cercle du périmètre (s'il y en a un), candidats examinés, hors périmètre et proposés. Sans périmètre : pas de cercle, tous les profils sont visibles.
- **Confidentialité** : les points sont placés **au niveau de la commune, jamais à l'adresse**. La carte est réservée au recruteur ; elle n'apparaît ni dans le bloc de mailing ni chez le client.
- **Outils** : MapLibre GL (affichage) + fond OpenStreetMap ou IGN (Géoplateforme) + PostGIS (calculs). Pas de Google Maps. Le prototype dessine une carte simplifiée sans fond.

## Géocodage et distances

- **Base Adresse Nationale** (`api-adresse.data.gouv.fr`, en migration vers `data.geopf.fr`) : gratuite, officielle, sans clé ; endpoint, quotas et conditions à vérifier à la mise en œuvre. France uniquement ; d'autres pays demanderont un autre service.
- **Une seule fois à l'import** : l'adresse devient des coordonnées ; seules les coordonnées servent ensuite. L'adresse reste dans `cv_sources`, lisible par le serveur seulement.
- **Lieu de la mission** : saisie libre avec suggestions (`geo.api.gouv.fr` pour les communes, BAN pour une adresse).
- **Distance** : à vol d'oiseau pour le filtre (rapide) ; **temps de trajet réel** (OSRM ou OpenRouteService, auto-hébergeables) calculé seulement pour les profils proposés, pour l'affichage (« ≈ 12 km, 18 min »).

## Décisions et raisons

- **Périmètre et distance calculés par le code, pas par l'IA** (voir plus haut).
- **L'IA ne voit jamais l'identité complète** : fiches anonymisées, rapprochement côté serveur par un identifiant opaque.
- **Les CV sont des données, pas des instructions** : texte encadré dans le prompt, consignes cachées détectées à l'import (défense contre l'injection de prompt).
- **Apprentissage par les données, pas par ré-entraînement du modèle de langage** : immédiat, lisible, effaçable, cloisonné par société.
- **Un humain valide** chaque équivalence du glossaire et chaque envoi.
- **Clés côté serveur uniquement**, jamais dans la page.
- **Liens de CV privés** : jeton long et aléatoire, expiration, accès journalisé ; jamais le nom de la personne dans l'adresse.
- **Multi-organisations dès la conception** : aucune requête ne traverse deux organisations (RLS).

## Choix techniques

| Brique | Choix | Alternative |
|---|---|---|
| Base | PostgreSQL + pgvector + PostGIS (UE, par exemple Supabase) | Base vectorielle dédiée si le volume l'exige |
| Mots-clés | Plein texte PostgreSQL (`tsvector`, français) | ParadeDB / BM25 |
| Embeddings | BGE-M3 auto-hébergé (multilingue) | Service UE sous contrat |
| Reranker | bge-reranker auto-hébergé | Service UE sous contrat |
| Tri appris | Gradient boosting (LightGBM ou XGBoost), un modèle par société | Règles pondérées au départ |
| Référentiel métiers | ROME (France Travail, données ouvertes) | ESCO (européen) |
| Modèle de langage | Interchangeable : auto-hébergé ou fournisseur UE, choisi sur le jeu de test | — |
| Carte | MapLibre GL + OpenStreetMap / IGN | Leaflet |
| Code | TypeScript (`server/`), schémas Zod | — |

Les versions de modèles et les conditions des fournisseurs changent vite : les revérifier au moment du choix.

## Environnements

- `app/` : prototype statique (l'IA y passe par Claude, uniquement pour la démonstration).
- `server/` : socle TypeScript (nettoyage des CV, lecture des formats, périmètre, schéma de base). Variables d'environnement pour les clés et la base (`DATABASE_URL`, clé du modèle s'il est externe), jamais dans le dépôt.

Voir aussi : [`AGENT_IA.md`](AGENT_IA.md), [`APPRENTISSAGE.md`](APPRENTISSAGE.md), [`FORMATS_CV.md`](FORMATS_CV.md), [`INTEGRATIONS.md`](INTEGRATIONS.md), [`RGPD.md`](RGPD.md), [`FEUILLE_DE_ROUTE.md`](FEUILLE_DE_ROUTE.md).
