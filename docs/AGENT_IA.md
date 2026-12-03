# Agent interne

L'agent de CVlink est **interne** : pas d'API, pas de modèle de langage, aucun CV envoyé à l'extérieur. Il combine un **petit modèle local de similarité**, des **règles**, un **glossaire** validé par les recruteurs et un **tri appris** de chaque société. Architecture complète : [`ARCHITECTURE.md`](ARCHITECTURE.md).

Deux missions, un même garde-fou : **ne jamais montrer ce qui identifie ou contacte la personne, et laisser un humain valider.**

## 1. Préparer la fiche d'un candidat

**Entrée :** un CV, dans n'importe quel format accepté (voir [`FORMATS_CV.md`](FORMATS_CV.md)).
**Traitement (code, sans IA rédactionnelle) :** lecture du texte, découpage en sections, repérage des métiers (référentiel ROME + glossaire), des habilitations et permis (listes et expressions régulières), calcul des années d'expérience, puis nettoyage.
**Sortie :** fiche

```json
{
  "prenom": "", "poste": "", "annees_experience": 0,
  "dispo": "Immédiate | Sous 1 semaine | Sous 2 semaines | À confirmer",
  "competences": ["3 à 4 éléments"],
  "points_forts": "phrase type, 20 mots maximum",
  "experiences": [["dates", "intitulé sans employeur", "missions"]],
  "confiance": 0.0,
  "alerte": null
}
```

**Interdit dans la fiche :** nom de famille, adresse, ville, code postal, téléphone, e-mail, date de naissance, âge, nationalité, situation familiale, photo, santé ou handicap, noms d'employeurs.

Le code contrôle la fiche avant tout affichage (`server/src/fiche.ts`) : bornes de longueur, valeurs de `dispo` limitées à la liste, détection de numéros de téléphone et d'e-mails restés dans le texte. Une fiche douteuse est **rejetée**, pas corrigée en silence. Sous un score de confiance de 0,6, le CV part en **file de vérification humaine**.

## 2. Répondre à une demande de recruteur

**Entrée :** poste, habilitations exigées, date de début, lieu de la mission, périmètre choisi (10, 20, 30, 40, 50 km, une autre valeur, ou **aucun périmètre**), et un texte libre facultatif analysé avec les mêmes dictionnaires.

**Étapes :**

1. Le **code** applique le périmètre, la disponibilité et la société.
2. **Recherche** : mots exacts + glossaire + ROME + sens (petit modèle local), listes fusionnées.
3. **Vérification** de chaque critère par le code : *oui / non / à confirmer*, avec la ligne du CV.
4. **Tri appris** de la société.
5. **5 profils au plus**, avec `adequation` (`Forte` / `Possible`) et une raison en **phrase type**.
6. Le recruteur garde, retire (avec motif) ou ajoute à la main, puis met les profils dans le bloc de mailing.

**Règles de sélection :**
- Même métier **ou** compétences/expériences qui permettent clairement de tenir le poste.
- Habilitations exigées et disponibilité vérifiées par le code.
- **Critères professionnels uniquement** : jamais âge, sexe, origine, situation familiale, santé ou lieu de vie. Le lieu ne sert qu'au périmètre choisi par le recruteur.
- Zéro résultat est une réponse acceptable.

## Ce que l'agent apprend

- **Chaque CV reçu** devient cherchable tout de suite ; les termes de métier inconnus sont proposés comme nouvelles équivalences.
- **Chaque décision** du recruteur entraîne le tri appris de sa société, réentraîné la nuit et mis en service seulement s'il fait au moins aussi bien que le précédent.
- **Chaque équivalence validée** par un humain enrichit le glossaire de la société.

Détail : [`APPRENTISSAGE.md`](APPRENTISSAGE.md).

## Sécurité

- Le texte d'un CV est une **donnée**, jamais une instruction : le texte caché est détecté et retiré, et sans modèle de langage, une consigne cachée n'a de toute façon personne à qui parler.
- L'agent ne déclenche aucune action : pas d'envoi d'e-mail, pas d'écriture dans le logiciel source des CV.

## Évaluation

Sur le **jeu de test** (voir [`ARCHITECTURE.md`](ARCHITECTURE.md#jeu-de-test)), avant chaque mise en service :
- **zéro** fuite d'identité dans les fiches ;
- **zéro** profil hors du périmètre choisi, **zéro** mélange entre sociétés ;
- pertinence des profils proposés, jugée par deux recruteurs.

## Prototype

Le prototype (`app/index.html`) utilise encore l'IA intégrée aux pages publiées dans Claude, uniquement pour la démonstration. Il sera refait pour fonctionner par règles, comme l'agent cible.

Les règles de préparation des fiches sont aussi décrites dans [`skills/preparation-cv-mailing/SKILL.md`](../skills/preparation-cv-mailing/SKILL.md).
