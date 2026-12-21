# CVlink — consignes pour Claude Code

- Produit SaaS pour sociétés RH et agences d'emploi. Interface et docs en français ; README et carnet de bord aussi en anglais.
- **Agent interne** (`server/src/agent/`) : jamais d'API d'IA ni de modèle de langage.
- Après tout changement de l'agent : `cd server && npm run typecheck && npm test && npm run agent` (la dernière commande intègre l'agent dans `app/index.html`, entre les repères `AGENT` : ne pas modifier ce bloc à la main).
- **Zéro fuite** : prénom seul, jamais de nom, contact, ville ni employeur dans une fiche. Dans le doute, retirer la phrase.
- Aucun CV réel dans le dépôt : uniquement `server/tests/fixtures/` (CV fictifs).
- Ne jamais mélanger les données de deux sociétés ; le périmètre est calculé par le code, l'agent ne reçoit ni lieu ni distance.
- Tenir à jour `CHANGELOG.md`, `CARNET_DE_BORD.md` et `LOGBOOK.md`.
