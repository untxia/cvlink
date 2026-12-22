# Feuille de route

## Étape 0 — Prototype ✅
- Page autonome : liste, recherche, bloc de mailing, copie vers une messagerie, fiche CV résumée (prénom seul, sans employeur).
- Agent interne par règles, intégré à la page : fiche depuis un CV brut ; réponse à une demande de recruteur avec périmètre.
- Identité visuelle (logo 3D, charte v2.0).

## Étape 1 — Cadrage produit
- [ ] Choisir le premier segment visé (agences d'intérim, cabinets de recrutement, RH d'entreprise) et interroger 5 à 10 recruteurs de ce segment.
- [ ] Définir l'offre : qui paie, quoi, à quel prix.
- [ ] Choisir le nom commercial définitif et vérifier sa disponibilité (marque, domaine, réseaux).
- [ ] Trouver un **premier client pilote** et un **export réel** (voir [`INTEGRATIONS.md`](INTEGRATIONS.md)).
- [ ] Revue RGPD ([`RGPD.md`](RGPD.md)) : rôles, contrat de sous-traitance, hébergeur (pas de prestataire d'IA).

## Étape 2 — Socle serveur
(Les formats de CV à lire, et l'ordre de mise en œuvre, sont dans [`FORMATS_CV.md`](FORMATS_CV.md).)
- [ ] Hébergement UE, base PostgreSQL, cloisonnement par organisation.
- [ ] Authentification, rôles (administrateur, recruteur).
- [ ] Lecture des CV : PDF texte, texte, Markdown, HTML, puis Word et OCR (scans, images), puis JSON Resume, Europass et exports d'ATS, puis pages web et CV interactifs.
- [ ] Profil canonique, score de confiance, file de vérification, détection de texte caché.
- [ ] Import de fichiers (CSV + PDF), géocodage (Base Adresse Nationale).
- [ ] Nettoyage automatique (nom, adresse, téléphone, e-mail, employeurs) avec tests.
- [ ] Interface connectée à la base à la place des données du prototype.

## Étape 3 — Recherche et assistant
- [x] Périmètre au choix (rayon en km ou aucun), suggestion d'élargissement — `server/src/distance.ts`.
- [x] Carte du monde (MapLibre + OpenFreeMap) et recherche de lieu dans tous les pays.
- [x] Base multi-sociétés écrite et testée (`supabase/migrations/`) ; installée sur Supabase (Paris) ; reste l'écran de connexion.
- [ ] Géocodage des candidats à l'import (Base Adresse Nationale en France).
- [x] Jeu de test fictif : 1000 CV générés, 14 demandes avec les profils attendus (à compléter).
- [x] Extraction par règles : sections, métiers (ROME + glossaire), habilitations et permis, années d'expérience.
- [ ] Petit modèle local de similarité (ONNX, sur processeur), choisi sur le jeu de test.
- [ ] Recherche hybride (plein texte + pgvector) avec variantes du glossaire et du référentiel ROME, fusion RRF.
- [ ] Évaluation (zéro fuite d'identité, zéro sortie du périmètre choisi, zéro mélange entre organisations).
- [ ] Journalisation des demandes (sans CV complet).

- [ ] Journal des événements (profil gardé, retiré, envoyé, entretien, placement) par société — voir [`APPRENTISSAGE.md`](APPRENTISSAGE.md).
- [ ] Glossaire des métiers et fiches clients par société.
- [ ] Tri appris par société (*learning to rank*) sur les Garder / Retirer, réentraîné la nuit.
- [ ] Vérification critère par critère par le code, avec citation du CV ; explications en phrases types.
- [ ] Plus tard : adaptateur du petit modèle local par société, mis en service seulement s'il fait mieux.

## Étape 4 — Pilote
- [ ] Liens de fiches privés, avec expiration, pour les destinataires externes.
- [ ] Marque blanche : logo et coordonnées de l'organisation dans le bloc de mailing.
- [ ] Pied de bloc : confidentialité et désinscription.
- [ ] Formation courte des recruteurs du client pilote.

## Étape 5 — Ouverture
- [ ] Connecteurs vers les logiciels de gestion les plus utilisés.
- [ ] Envoi intégré (en plus du copier/coller), avec suivi des ouvertures de fiches.
- [ ] Tarification, facturation, documentation d'aide.

## Idées pour plus tard
- Trajet réel par la route au lieu du vol d'oiseau ; autres pays que la France.
- Rayon réglable par type de poste.
- Mémoriser les demandes récurrentes des clients.
- Statistiques : demandes traitées, profils proposés, entretiens obtenus.
- Application mobile pour les recruteurs.
