# Accessibilité (A11y)

**Objectif : WCAG 2.2 niveau AA.** CVlink n'est pas encore déclaré conforme : les contrôles automatiques ne trouvent qu'une partie des problèmes. Il manque un audit humain (RGAA) avec un vrai lecteur d'écran.

## En place

- **Clavier** : tout se fait sans souris. Lien « Aller au contenu », flèches entre les rubriques, contour de focus visible. Une fiche ouverte garde le focus, `Échap` la ferme et rend le focus au prénom.
- **Lecteurs d'écran** : zones et titres de page, noms des boutons, annonces des résultats. La carte est doublée d'une liste de candidats et de champs de saisie.
- **Lecture** : contraste d'au moins 4,5:1 pour le texte, vérifié par `server/scripts/generer-couleurs.mjs` pour les 5 palettes, de jour et de nuit. La couleur n'est jamais seule à porter une information.
- **Réglages** : jour, nuit ou auto ; texte normal, grand, très grand ; contraste renforcé ; lecture facilitée ; animations réduites. Le réglage « réduire les animations » de l'appareil est respecté, ainsi que le mode contraste élevé de Windows.

## Contrôlé le 22 décembre 2026

- axe-core sur toutes les rubriques, la fiche, la comparaison, la connexion et l'espace société : 0 problème. Cinq configurations : jour, nuit, ordinateur, très grand texte avec contraste renforcé, petit écran.
- Parcours au clavier automatisé dans Chromium.

## Reste à faire

- Essai avec NVDA, VoiceOver et TalkBack, puis avec des personnes concernées.
- Audit RGAA et déclaration d'accessibilité avant la vente.
- Espace société une fois connecté : écrans non contrôlés, les comptes étant fermés.
- Fond de carte : ses couleurs viennent d'OpenFreeMap et n'ont pas été mesurées.
