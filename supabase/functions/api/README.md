# Fonction `api`

`api.js` est **généré** : `cd server && npm run api`. Le code lisible est dans `server/src/api/`.

Mise en ligne : la fonction Supabase importe `api.js` à une version précise de ce dépôt (numéro de commit), donc une modification ici ne change rien en ligne tant que la fonction n'est pas remise en ligne.

La fonction vérifie elle-même les comptes (`verify_jwt` désactivé), car elle reçoit aussi les mails et la tâche de nuit.

Secrets à régler dans Supabase (Edge Functions → Secrets), jamais dans le dépôt :

| Nom | Rôle |
|---|---|
| `DOMAINE_RECEPTION` | Domaine qui reçoit les mails, par exemple `cv.nextleveldev.fr` |
| `BREVO_API_KEY` | Clé Brevo, pour récupérer les pièces jointes |
