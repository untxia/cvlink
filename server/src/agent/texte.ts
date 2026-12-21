/**
 * Outils de texte de l'agent : normalisation, découpage en mots, mots vides.
 * Sans dépendance : ce module tourne aussi dans le navigateur (prototype).
 */

/** Minuscules, sans accents, apostrophes et tirets unifiés, espaces réduits. */
export function norm(s: string): string {
  return String(s ?? "")
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/[‐‑‒–—―]/g, "-")
    .replace(/[ \t\u00a0]+/g, " ")
    .trim();
}

const MOTS_VIDES = new Set(
  (
    "a au aux avec ce ces cette d de des du en et il ils je la le les leur lui ma mes mon ne nos notre nous " +
    "on ou par pas pour qu que qui sa se ses son sur ta te tes ton tu un une vos votre vous y l s n c j m t " +
    "est sont etre avoir ont dans chez plus tres bien tout tous toute toutes faire fait sans sous entre " +
    "cherche recherche recherchons besoin profil poste mission urgent urgente h f hf cdi cdd interim semaine semaines " +
    "mois jour jours ans an annee annees debut debuter partir lundi mardi mercredi jeudi vendredi samedi dimanche"
  ).split(" "),
);

/** Racine très légère : retire le pluriel et quelques terminaisons fréquentes. */
export function racine(mot: string): string {
  let m = mot;
  if (m.length > 3 && /[sx]$/.test(m)) m = m.slice(0, -1);
  if (m.length > 5) m = m.replace(/euse$/, "eur").replace(/rice$/, "eur");
  if (m.length > 4 && /e$/.test(m)) m = m.slice(0, -1);
  return m;
}

/** Mots utiles d'un texte (normalisés, sans mots vides, racinisés). */
export function mots(s: string): string[] {
  const out: string[] = [];
  for (const w of norm(s).split(/[^a-z0-9]+/)) {
    if (w.length < 2 || MOTS_VIDES.has(w)) continue;
    out.push(racine(w));
  }
  return out;
}

/** Vrai si `phrase` apparaît dans `texte` comme suite de mots entiers (sans tenir compte des accents). */
export function contientExpression(texte: string, phrase: string): boolean {
  const p = norm(phrase).replace(/[^a-z0-9]+/g, " ").trim();
  if (!p) return false;
  const t = " " + norm(texte).replace(/[^a-z0-9]+/g, " ").trim() + " ";
  return t.includes(" " + p + " ");
}

/** Distance d'édition (pour tolérer une faute de frappe sur un mot long). */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length]!;
}

/** Deux mots sont « proches » s'ils sont égaux, ou s'ils sont longs et ne diffèrent que d'une lettre. */
export function motsProches(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length < 6 || b.length < 6) return false;
  return levenshtein(a, b) <= 1;
}
