# Comptes et connexion

**État : prêts, désactivés.** L'écran est dans `app/connexion.html`. Aucun lien n'y mène depuis la page. Tant que `comptesActifs` vaut `false` dans `app/config.js`, les champs sont bloqués et rien n'est envoyé.

Le même réglage ferme `app/espace.html` (import des CV). La base a son propre verrou : même en contournant les pages, personne ne peut créer de compte (`supabase/migrations/20261222064142_verrou_inscriptions.sql`).

## Ce que l'écran sait faire

Se connecter, créer un compte, confirmer son adresse, changer un mot de passe oublié, créer l'espace de sa société (nom et pays), se déconnecter. Les messages ne révèlent jamais si une adresse a déjà un compte.

Une fois connecté, l'écran mène à `espace.html`. Pas encore fait : relier la page principale aux candidats enregistrés (elle montre toujours la démo).

## Avant d'activer

Dans Supabase, projet « cvlink », rubrique Authentication :

1. Vérifier les réglages ci-dessous **avant** de lever le verrou.
2. Garder la **confirmation de l'adresse e-mail**.
3. Mot de passe : 12 caractères au moins.
4. Adresses de retour autorisées : seulement l'adresse réelle de `connexion.html`.
5. Brancher un vrai service d'envoi d'e-mails : celui fourni par Supabase est limité et fait pour les essais.
6. Double authentification pour les administrateurs.
7. Conditions d'utilisation, politique de confidentialité et contrat de sous-traitance RGPD prêts.

## Activer

Deux gestes, dans cet ordre :

1. Dans Supabase, éditeur SQL : `update prive.ouverture set inscriptions = true;`
2. Dans `app/config.js` : `comptesActifs: true`.

Pour refermer, remettre `false` aux deux endroits. Le verrou de la base bloque les nouveaux comptes, pas la connexion de comptes déjà créés.

L'adresse et la clé **publique** y sont déjà. Jamais la clé `service_role` ni une clé `sb_secret_…`.
