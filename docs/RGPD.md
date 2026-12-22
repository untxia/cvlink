# Données personnelles (RGPD)

> Ce document est une **analyse de départ**, pas un avis juridique. Il doit être revu par le **DPO ou le conseil juridique** de l'organisation qui déploie CVlink avant tout traitement de données réelles.

## Données concernées

Un CV contient : identité, coordonnées, adresse, parcours, parfois âge, photo, situation familiale, permis, santé (rarement). Ce sont des **données personnelles**, et certaines peuvent être sensibles.

## Ce que CVlink fait avec

| Traitement | Données | Qui voit quoi |
|---|---|---|
| Import depuis la source des CV | CV complet | Serveur CVlink uniquement |
| Géocodage | Adresse → coordonnées | Service de géocodage ; seules les coordonnées sont conservées pour la recherche |
| Agent interne | Profil nettoyé (sans nom, adresse, téléphone, e-mail, employeurs) | Serveur CVlink uniquement : pas d'API, pas de prestataire d'IA |
| Mailing | Prénom, poste, expérience, disponibilité + lien vers une fiche résumée | Entreprise destinataire |

## Rôles

Quand CVlink est proposé à des organisations clientes, **l'organisation est responsable de traitement** pour les CV de ses candidats et **CVlink est son sous-traitant** : un contrat de sous-traitance (art. 28) est nécessaire, ainsi que la liste de ses propres sous-traitants (hébergeur, service de géocodage ; aucun prestataire d'IA).

## Principes appliqués

- **Minimisation.** Le destinataire ne voit que le prénom et un résumé du parcours. L'IA ne reçoit pas l'identité.
- **Limitation de la finalité.** Les CV servent à proposer des candidats à des entreprises qui recrutent, rien d'autre.
- **Intervention humaine.** L'IA **propose**, un recruteur **décide** et envoie. Aucune décision automatisée n'est prise sur une personne.
- **Non-discrimination.** L'IA n'utilise que des critères professionnels ; âge, sexe, origine, situation familiale, santé et lieu de vie sont exclus de la sélection (le rayon kilométrique est un critère opérationnel de la mission).
- **Sécurité.** Hébergement en UE, accès par identifiant, liens de CV à jeton aléatoire, journal d'accès, clés API hors du dépôt.

## Services de carte (gratuits, sans clé)

- **OpenFreeMap** (fond de carte) et **jsDelivr** (programme de carte) reçoivent l'adresse IP du recruteur et la zone affichée.
- **Photon** reçoit seulement le nom du lieu de mission tapé, quand il n'est pas trouvé parmi les villes déjà chargées. Jamais l'adresse d'un candidat.
- La position (« Autour de moi ») est arrondie à environ 1 km et reste dans le navigateur ; le fond de carte affiché révèle toutefois la zone.
- Ces services sont offerts sans garantie. Avant la vente : héberger la carte et la recherche de lieux, ou prendre une offre avec engagement.

## Services appelés par l'espace société

| Service | Ce qu'il reçoit | Où |
|---|---|---|
| Supabase | CV, fiches, comptes | Base et fichiers à Paris ; **à vérifier** : la fonction `api` s'exécute au plus près de l'appelant, sauf réglage de région |
| geo.api.gouv.fr | Code postal du candidat (sans nom ni adresse), ville de la mission | État français |
| jsDelivr | Adresse IP du recruteur (chargement des programmes, dont l'OCR) ; jamais un CV | Réseau mondial |
| Brevo (quand la réception sera branchée) | Mails de candidature transférés, avec leurs pièces jointes | Durée de conservation chez Brevo et contrat à vérifier |

Les documents reçus par mail qui ne sont pas des CV ne sont pas enregistrés. Effacer un candidat efface aussi ses fichiers.

## Points à valider avant la mise en service

1. **Base légale** et information des candidats : mention dans le dossier d'inscription ou la politique de confidentialité de l'organisation que le profil peut être présenté à des entreprises clientes sous forme résumée (prénom seul, sans coordonnées). Vérifier si un **consentement** est requis pour une présentation sous forme de lien.
2. **Pas de prestataire d'IA** : l'agent est interne, aucun CV ne sort de CVlink. Les sous-traitants à couvrir par un contrat sont l'hébergeur de la base et, le cas échéant, le service de géocodage (qui ne reçoit que des adresses).
3. **Analyse d'impact (AIPD)** : à envisager, le traitement automatisé de profils de candidats étant un cas à risque.
4. **Durée de conservation** des CV et des liens de fiche (expiration automatique).
5. **Droits des personnes** : accès, rectification, effacement, opposition — prévoir la suppression d'un candidat de la base et des liens actifs.
6. **Registre des traitements** à compléter.
7. **Logiciel source des CV** : vérifier que l'export de données est autorisé par le contrat avec son éditeur.
8. **Photo, âge, situation familiale** présents dans les CV : ne jamais les afficher ; envisager de ne pas les importer.

## Dans ce dépôt

- Aucun CV réel. Les 6 CV de `app/cv/` sont fictifs ; leurs noms de fichiers sont des identifiants opaques.
- `.gitignore` bloque les dossiers de données réelles (`data/`, `exports/`, `cv-reels/`, `*.csv`, `.env`).
- En cas de fuite de données dans un commit : voir [`SECURITY.md`](../SECURITY.md).
