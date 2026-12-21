/**
 * Apprentissage continu, société par société (docs/APPRENTISSAGE.md) :
 * les choix du recruteur (profil gardé ou retiré) ajustent les poids du tri.
 * Modèle simple et explicable (régression logistique), rappelé vers les poids
 * de départ pour ne pas dériver avec peu de données. Un nouveau tri n'est mis
 * en service que s'il fait au moins aussi bien que l'ancien sur des décisions mises de côté.
 */
import { CARACTERISTIQUES, POIDS_DEFAUT, scorer, type Caracteristiques, type Poids } from "./moteur.js";

export interface Exemple {
  caracteristiques: Caracteristiques;
  /** true : le recruteur a gardé le profil ; false : il l'a retiré. */
  garde: boolean;
}

export function ajusterPoids(
  depart: Poids,
  exemples: readonly Exemple[],
  options: { iterations?: number; taux?: number; rappel?: number } = {},
): Poids {
  const iterations = options.iterations ?? 300;
  const taux = options.taux ?? 0.2;
  const rappel = options.rappel ?? 0.02;
  const p: Poids = { ...depart };
  if (!exemples.length) return p;
  for (let it = 0; it < iterations; it++) {
    const grad: Record<string, number> = { biais: 0 };
    for (const k of CARACTERISTIQUES) grad[k] = 0;
    for (const e of exemples) {
      const err = scorer(e.caracteristiques, p) - (e.garde ? 1 : 0);
      grad.biais! += err;
      for (const k of CARACTERISTIQUES) grad[k]! += err * e.caracteristiques[k];
    }
    p.biais -= taux * (grad.biais! / exemples.length + rappel * (p.biais - POIDS_DEFAUT.biais));
    for (const k of CARACTERISTIQUES) p[k] -= taux * (grad[k]! / exemples.length + rappel * (p[k] - POIDS_DEFAUT[k]));
  }
  for (const k of [...CARACTERISTIQUES, "biais"] as const) p[k] = Math.round(p[k] * 1000) / 1000;
  return p;
}

/** Part des décisions que le tri aurait prédites (gardé si score ≥ 0,5). */
export function exactitude(poids: Poids, exemples: readonly Exemple[]): number {
  if (!exemples.length) return 0;
  const bons = exemples.filter((e) => (scorer(e.caracteristiques, poids) >= 0.5) === e.garde).length;
  return bons / exemples.length;
}

export interface Reentrainement {
  poids: Poids;
  misEnService: boolean;
  avant: number;
  apres: number;
  raison: string;
}

/**
 * Réentraîne le tri d'une société (à lancer la nuit). Une décision sur trois est mise de côté
 * pour comparer l'ancien et le nouveau tri ; le nouveau n'est gardé que s'il fait au moins aussi bien.
 */
export function reentrainer(actuel: Poids, exemples: readonly Exemple[], options: { minimum?: number } = {}): Reentrainement {
  const minimum = options.minimum ?? 30;
  if (exemples.length < minimum) {
    return { poids: actuel, misEnService: false, avant: 0, apres: 0, raison: `Pas encore assez de décisions (${exemples.length}/${minimum}).` };
  }
  const entrainement = exemples.filter((_, i) => i % 3 !== 2);
  const validation = exemples.filter((_, i) => i % 3 === 2);
  const nouveau = ajusterPoids(actuel, entrainement);
  const avant = exactitude(actuel, validation);
  const apres = exactitude(nouveau, validation);
  if (apres >= avant) return { poids: nouveau, misEnService: true, avant, apres, raison: "Nouveau tri mis en service." };
  return { poids: actuel, misEnService: false, avant, apres, raison: "Le nouveau tri ne faisait pas mieux : l'ancien est conservé." };
}
