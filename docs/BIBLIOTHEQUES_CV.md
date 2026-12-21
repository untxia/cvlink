# Bibliothèques de CV pour les tests

Relevé du 22 décembre 2026. Revérifier la licence avant tout téléchargement.

| Source | Contenu | Licence affichée | Avis |
|---|---|---|---|
| **Générateur CVlink** (`server/tests/fixtures/generateur-cv.ts`) | CV français fictifs, 23 métiers, bonnes réponses connues, pièges de confidentialité | Interne | **Utilisé** : 1000 CV à chaque test |
| [Mots-clés de CV par métier](https://www.data.gouv.fr/datasets/mots-cles-de-cv-par-metier) | 1 911 métiers du ROME, intitulés de poste, mots-clés (CSV) | Licence Ouverte 2.0 | **À importer en premier** : pas de CV, mais élargit le référentiel (55 métiers aujourd'hui) |
| [ResumeExtractBench](https://huggingface.co/datasets/Careerflow/ResumeExtractBench) | CV en PDF difficiles à lire, fictifs, avec réponses | CC-BY-4.0 | Utile pour la lecture des PDF ; surtout en anglais |
| [resume-parsing-vision](https://huggingface.co/datasets/sukhrobnurali/resume-parsing-vision) | 1 000 CV fictifs (images, texte, réponses) | CC-BY-4.0 | Anglais, métiers de l'informatique : peu utile |
| [datasetmaster/resumes](https://huggingface.co/datasets/datasetmaster/resumes) | 4 820 CV, dont des vrais anonymisés | MIT | À éviter : vrais CV, anonymisation non vérifiable |
| [opensporks/resumes](https://huggingface.co/datasets/opensporks/resumes) | 2 480 CV repris d'un site d'emploi | CC0 affichée | À éviter : origine douteuse (collecte sur un site tiers) |

Aucune bibliothèque ouverte de CV **français** pour les métiers de l'intérim n'a été trouvée.

**Limite** : le générateur est écrit par nous. 100 % sur ses CV ne veut pas dire 100 % sur de vrais CV. Il faut une vingtaine de vrais CV, avec l'accord écrit des personnes, gardés **hors du dépôt**.
