# Carnet de bord — CVlink

<p><strong>Français</strong> · <a href="LOGBOOK.md">English</a> · <a href="README.md">README</a></p>

Ce carnet raconte **ce qui a été fait, ce qui a été décidé et pourquoi**, dans l'ordre. Le détail technique de chaque version est dans le [`CHANGELOG.md`](CHANGELOG.md).

Les entrées les plus récentes sont en haut.

---

## 22 décembre 2026 (matin) — Couleurs vives, jour et nuit, réglages, accessibilité

**Décisions**
- Les couleurs étaient trop ternes : cinq palettes vives au choix, Lagon par défaut.
- Tous les comptes restent fermés, y compris l'Espace société, jusqu'au feu vert de Christophe.

**Fait**
- **Jour et nuit** : un bouton en haut, sur toutes les pages ; la carte suit.
- **Réglages** : couleurs, taille du texte, contraste, animations, lieu et distance de départ, nombre de profils, texte et signature du mail, apprentissage de l'agent.
- **Accessibilité** : clavier, lecteurs d'écran, texte agrandi. Contrôles automatiques sans erreur ; l'audit humain reste à faire (`docs/ACCESSIBILITE.md`).
- **Verrou** : fermé sur les pages et dans la base.

---

## 22 décembre 2026 (nuit) — Comparer, avec l'agent, et écran de connexion

**Décisions**
- Le recruteur peut mettre plusieurs candidats côte à côte et en garder plusieurs d'un coup.
- L'écran de connexion est prêt, mais **désactivé**.

**Fait**
- **Comparer** : 2 à 4 candidats depuis la liste, ou tous ceux que l'agent propose. Poste, expérience, disponibilité, distance, compétences.
- **L'agent y participe** (`server/src/agent/comparaison.ts`) : il lit le besoin, dit ce qui est prouvé, ce qui manque, et quelle question poser. Il ne désigne jamais de gagnant. Chaque choix lui sert à apprendre.
- **Connexion** (`app/connexion.html`, mode d'emploi dans `docs/COMPTES.md`) : compte, mot de passe oublié, espace de la société. Essayé avec un faux serveur, pas encore avec le vrai.

---

## 22 décembre 2026 (nuit) — Une société peut ajouter ses CV

**Décisions**
- Pour les tests, la société utilise les CV qu'elle a **déjà reçus** : réponses à ses annonces et candidatures spontanées.
- Boîte mail : la société **transfère** ses candidatures vers une adresse CVlink. CVlink n'entre jamais dans sa boîte. Lire Gmail directement imposerait un audit de sécurité annuel de Google.
- Une fiche n'est proposée qu'après validation par une personne.

**Fait**
- Nouvelle page [`app/espace.html`](app/espace.html) : compte, import, fiches à valider, recherche, boîte mail.
- Lecture de Word, OpenDocument, mails enregistrés, scans et photos. Les scans sont lus sur l'appareil du recruteur.
- Essai en ligne avec un mail fictif (un Word et un PDF) : CV rangés, anonymisés, puis tout effacé, fichiers compris.

**À savoir** : la réception des mails attend un domaine et une clé Brevo. Aucun vrai CV avant l'accord RGPD signé.

---

## 22 décembre 2026 (nuit) — Style « Relief » et base installée

**Décisions**
- Style choisi parmi quatre : **Relief** (touches en 3D) avec la **grande carte**, et beaucoup d'animations.
- « untxia's Project » mis en pause sur Supabase pour libérer une place gratuite.

**Fait**
- Page refaite en cinq rubriques : Chercher, Candidats, Mail, Ajouter, Retours. La carte vient en premier, les profils se décident un par un (boutons, glissement du doigt ou flèches du clavier).
- Chaque animation répond à un geste. Elles s'arrêtent si l'appareil demande moins de mouvement.
- Base installée sur Supabase, projet « cvlink », à Paris. Contrôlée identique à la version testée (`server/scripts/empreinte-base.sql`), et 7 essais de cloisonnement réussis en ligne.

**Reste à faire** : l'écran de connexion. La page est toujours une démo et n'écrit rien dans la base.

---

## 22 décembre 2026 (nuit) — CVlink se prépare au monde entier

**Décision** : préparer dès maintenant les autres pays (données, comptes, carte, langues), tout en vérifiant chaque pays avant de l'ouvrir à la vente.

**Fait**
- **Base multi-sociétés** (`supabase/migrations/`) : comptes, invitations, trois rôles, pays, langue, devise, liens privés, effacement automatique. 28 tests : une société ne voit jamais les données d'une autre. **Pas encore installée sur Supabase.**
- **Agent en sept langues** : français, anglais, espagnol, portugais, allemand, italien, néerlandais. 600 CV étrangers fictifs testés. Un certificat étranger n'est jamais compté comme un CACES.
- **Carte du monde gratuite et sans clé**, recherche d'une ville dans tous les pays, bouton « Autour de moi », recherche par pays.
- Corrigé : « 2 caristes » (au pluriel) n'était pas compris.
- Relevé mondial des [bibliothèques de CV](docs/BIBLIOTHEQUES_CV.md).

**À savoir** : les CV de test sont écrits par nous. L'interface reste en français. Aucun pays n'est marqué « ouvert » tant que sa loi et ses habilitations n'ont pas été vérifiées.

---

## 22 décembre 2026 — L'agent interne fonctionne

**Décisions**
- CVlink devient un **logiciel SaaS** loué par abonnement. Hébergement retenu par défaut : Supabase (UE) et Vercel ; paiement (Stripe) en dernier.

**Fait**
- **Agent interne par règles**, sans API ni IA extérieure : il lit un CV, prépare la fiche anonyme, propose des profils avec preuves et apprend des Garder / Retirer. Il marche sur le site en ligne.
- **1000 CV français fictifs** générés à chaque test, et relevé des [bibliothèques de CV](docs/BIBLIOTHEQUES_CV.md) existantes. **171 tests**.
- Contrôle par les agents **Ikerle** (sécurité) et **Sendo** (solidité du code) ; tests automatiques ajoutés.

**À savoir** : ces résultats portent sur des CV inventés. Il faut de vrais CV, avec accord, pour connaître la vraie qualité.

---

## 3 décembre 2026 (soir) — Recherche par département ou région

**Décision** : en plus du rayon, le recruteur peut chercher **par département** (un ou plusieurs) ou **par région entière**.

**Fait**
- Prototype : choix « Département ou région… » dans la zone de recherche ; saisie par numéro (« 17 ») ou par nom (« Gironde », « Nouvelle-Aquitaine ») avec suggestions ; plusieurs choix possibles, retirables ; proposition d'ajouter le département voisin le plus fourni.
- Serveur : liste des 101 départements et 18 régions, recherche par départements dans `searchScope`, colonne `departement` dans la base ; 11 tests ajoutés, **118 tests** au total.
- Prototype en ligne : [untxia.github.io/cvlink](https://untxia.github.io/cvlink/).

---

## 3 décembre 2026 — Petit modèle local, apprentissage continu, documentation bilingue

**Décisions**
- **L'agent utilise un petit modèle local de similarité** qui reste dans CVlink : pas d'API, pas de modèle de langage, il ne rédige rien. Il sert à rapprocher les métiers voisins que le glossaire ne connaît pas encore.
- **Il apprend en continu** : chaque CV reçu est cherchable tout de suite et enrichit le glossaire (après validation humaine) ; chaque décision du recruteur entraîne le tri de sa société, réentraîné la nuit et mis en service seulement s'il fait au moins aussi bien qu'avant.
- **Démarrage à zéro** : il n'existe encore aucun CV ni aucun modèle de CV, et ce n'est pas bloquant. Le petit modèle est livré déjà entraîné sur des textes publics, le glossaire part du référentiel ROME, le tri appris est neutre au départ. Un **jeu de test fictif** (une cinquantaine de CV inventés) sert en attendant les vrais CV.
- **Lecture des CV par règles** (sections, ROME, habilitations, dates) ; les CV difficiles partent en file de vérification humaine.

**Fait**
- README en français ([`README.md`](README.md)) et en anglais ([`README.en.md`](README.en.md)), avec liens de l'un à l'autre.
- Ce carnet de bord, en français et en anglais ([`LOGBOOK.md`](LOGBOOK.md)).
- `docs/ARCHITECTURE.md` et `docs/AGENT_IA.md` réécrits pour l'agent interne ; formats de CV, apprentissage, RGPD, feuille de route et serveur alignés (plus de prestataire d'IA, plus de clé d'IA).

---

## 21 novembre 2026 — Agent interne, périmètre au choix

**Décisions**
- **Grok est abandonné.**
- **L'agent est interne à CVlink : pas d'API, pas de modèle de langage (LLM).** Il s'appuie sur la partie *recherche* du RAG : règles, glossaire, référentiel ROME, vérification des critères par le code, tri appris des retours des recruteurs.
- **Recherche retenue** : recherche hybride (mots exacts + synonymes), variantes du glossaire (principe du *RAG Fusion*, sans appel à une IA), re-tri, puis tri appris des Garder / Retirer de chaque société.
- **Périmètre au choix du recruteur ou de la société**, à chaque demande : 10, 20, 30, 40, 50 km, une autre valeur, ou **aucun périmètre**. Sans périmètre, la recherche se fait sur le parcours des personnes ; la distance est seulement affichée.
- La distance compte quand un périmètre est choisi : éviter de proposer quelqu'un à une heure de route, rapprocher les gens de chez eux.
- **Carte** pour situer les candidats, au niveau de la commune (jamais l'adresse).

**Fait**
- Prototype : choix du périmètre, bouton « Élargir à N km » ou « Sans périmètre », distance affichée sur chaque profil, carte simplifiée (mission, cercle, candidats examinés, hors périmètre, proposés).
- Serveur : filtre de périmètre refait (rayon facultatif, plafond facultatif par société), 13 tests ajoutés, **107 tests** au total.
- Documentation d'architecture mise à jour (sans Grok).

**Question posée ce jour-là** : petit modèle local de similarité, ou zéro modèle ? *Tranchée le 3 décembre : petit modèle local.*

---

## 26 octobre 2026 — CVlink devient un produit

**Décisions**
- **CVlink est un produit indépendant**, pour les sociétés RH, cabinets de recrutement, agences d'emploi et services RH. Plus aucun lien avec un client ou un logiciel précis.
- Nom **CVlink** (court, proche de l'idée de départ « CVTech Mailing »).
- L'agent doit lire **n'importe quel format de CV** (PDF, scans, Word, HTML, CV interactifs, exports d'ATS) et **apprendre de chaque CV reçu**, sans jamais mélanger les sociétés.
- Le **filtre de distance est calculé par le code**, jamais par l'IA. Rayon de 10 km, puis porté à 20 km.
- L'API envisagée à ce moment-là était **Grok** (abandonné le 21 novembre).

**Fait**
- Identité visuelle : logo 3D avec icône flottante, charte graphique v2.0 (tuile indigo, « CV » indigo, « LINK » turquoise).
- Dépôt GitHub [`untxia/cvlink`](https://github.com/untxia/cvlink) : README, licence propriétaire, guides de contribution et de sécurité, modèles d'issue.
- Documentation : architecture, agent, RGPD, intégrations, formats de CV, apprentissage, feuille de route.
- Prototype : réponse à une demande de recruteur (5 profils au plus), Garder / Retirer avec motif, critères *oui / non / à confirmer* avec preuve, journal d'apprentissage, glossaire validé par un humain.
- Socle serveur en TypeScript : nettoyage des CV (prénom seul, retrait des coordonnées et employeurs, détection de texte caché), lecture PDF / HTML / texte / JSON Resume, schéma PostgreSQL cloisonné par société.

---

## Octobre 2026 — Le point de départ

**Le besoin** : une agence d'intérim envoie à ses clients des mails de présentation de candidats. Les liens vers les CV pointaient vers des fichiers sur le poste du recruteur : ils ne marchaient chez personne d'autre.

**Fait**
- Premier prototype : liste de candidats, **bloc de mailing** copiable dans la messagerie (Poste · Candidat · Profil · Disponibilité), **prénom cliquable** qui ouvre une fiche CV résumée.
- Règles posées dès le départ : **prénom seul**, ni téléphone, ni adresse, ni e-mail, ni nom d'employeur ; on garde ce que la personne a fait ; **un humain relit toujours** avant l'envoi.

---

## Décisions en vigueur

| Sujet | Décision | Depuis |
|---|---|---|
| Positionnement | Produit indépendant pour les métiers du recrutement | 26 oct. 2026 |
| Affichage | Prénom seul, aucune coordonnée, aucun employeur | Oct. 2026 |
| Validation | Un humain relit avant chaque envoi et valide chaque équivalence du glossaire | Oct. 2026 |
| Agent | Interne, sans API, sans modèle de langage ; RAG côté recherche | 21 nov. 2026 |
| Modèle | Un petit modèle local de similarité, dans CVlink, sans API ; démarre sans aucun CV | 3 déc. 2026 |
| Recherche | Mots exacts + glossaire + ROME + petit modèle local, tri appris par société | 3 déc. 2026 |
| Lecture des CV | Par règles ; file de vérification humaine sous un score de confiance de 0,6 | 3 déc. 2026 |
| Zone de recherche | Au choix à chaque demande : rayon (10 à 50 km ou autre), départements, régions, ou aucune ; calculée par le code | 3 déc. 2026 |
| Carte | Candidats placés à la commune, jamais à l'adresse | 21 nov. 2026 |
| Apprentissage | En continu, par les données (CV reçus, retours, glossaire), cloisonné par société ; nouveau tri mis en service seulement s'il fait mieux | 3 déc. 2026 |

## Prochaines étapes

1. Constituer le **jeu de test fictif** : une cinquantaine de CV inventés, 30 à 50 demandes avec les profils que des recruteurs auraient retenus.
2. Refaire le prototype pour qu'il fonctionne par règles, sans l'IA de Claude.
3. Côté serveur : lecture des CV par règles, choix du petit modèle local sur le jeu de test, recherche, glossaire et ROME, tri appris.
4. Géocodage à l'import (Base Adresse Nationale) et vraie carte.
5. Passer le dépôt GitHub en **privé** (il est public).
