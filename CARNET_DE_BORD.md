# Carnet de bord — CVlink

<p><strong>Français</strong> · <a href="LOGBOOK.md">English</a> · <a href="README.md">README</a></p>

Ce carnet raconte **ce qui a été fait, ce qui a été décidé et pourquoi**, dans l'ordre. Le détail technique de chaque version est dans le [`CHANGELOG.md`](CHANGELOG.md).

Les entrées les plus récentes sont en haut.

---

## 3 décembre 2026 — Documentation bilingue

**Fait**
- README en français ([`README.md`](README.md)) et en anglais ([`README.en.md`](README.en.md)), avec liens de l'un à l'autre.
- Ce carnet de bord, en français et en anglais ([`LOGBOOK.md`](LOGBOOK.md)).
- Le README reflète la décision du 21 novembre : agent interne, sans API ni modèle de langage.

**Reste à aligner** : `docs/ARCHITECTURE.md` et `docs/AGENT_IA.md` décrivent encore un modèle de langage interchangeable ; ils seront réécrits pour l'agent sans LLM.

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

**Question ouverte**
- Faut-il un **petit modèle local de similarité** (il tourne sur le serveur, sans API, ne rédige rien) pour rapprocher les métiers voisins que le glossaire ne connaît pas encore ? Ou **zéro modèle**, avec un glossaire plus fourni au départ ?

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
| Recherche | Mots exacts + glossaire + ROME, re-tri, tri appris par société | 21 nov. 2026 |
| Périmètre | Au choix à chaque demande : 10 à 50 km, autre valeur ou aucun ; calculé par le code | 21 nov. 2026 |
| Carte | Candidats placés à la commune, jamais à l'adresse | 21 nov. 2026 |
| Apprentissage | Par les données (retours, glossaire), cloisonné par société | 26 oct. 2026 |

## Prochaines étapes

1. Trancher : petit modèle local de similarité, ou zéro modèle.
2. Réécrire `docs/ARCHITECTURE.md` et `docs/AGENT_IA.md` pour l'agent sans LLM.
3. Refaire le prototype pour qu'il fonctionne entièrement par règles, sans l'IA de Claude.
4. Constituer un **jeu de test** : 30 à 50 demandes avec les profils que des recruteurs auraient retenus.
5. Côté serveur : géocodage à l'import (Base Adresse Nationale), recherche, glossaire et ROME, tri appris.
6. Passer le dépôt GitHub en **privé** (il est public).
