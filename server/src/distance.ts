import { isDepartementCode } from "./departements.js";

/**
 * Filtre dur : organisation, disponibilité et périmètre.
 * Calculé par le CODE, jamais par l'IA.
 *
 * La zone est choisie par le recruteur à chaque demande :
 *  - un rayon en km (10, 20, 30, 40, 50 ou une autre valeur) : seuls les candidats du cercle sont examinés ;
 *  - un ou plusieurs départements, ou des régions entières (voir `departements.ts`) : seuls les candidats
 *    domiciliés dans ces départements sont examinés ;
 *  - `null` = aucun périmètre : tous les candidats de l'organisation sont examinés sur leur parcours,
 *    la distance est seulement calculée pour être AFFICHÉE et n'entre pas dans le classement.
 * L'IA ne reçoit jamais ni l'adresse, ni les coordonnées, ni la distance.
 */

export interface GeoPoint {
  /** Latitude en degrés décimaux (−90 à 90). */
  lat: number;
  /** Longitude en degrés décimaux (−180 à 180). */
  lon: number;
}

export interface CandidateGeo {
  id: string;
  organisationId: string;
  /** Coordonnées géocodées une seule fois à l'import ; null si l'adresse n'a pas pu être trouvée. */
  point: GeoPoint | null;
  /** Code du département (« 17 », « 2A », « 974 »), issu du géocodage ; null ou absent si inconnu. */
  departement?: string | null;
  disponible: boolean;
}

export interface EligibleCandidate<T extends CandidateGeo = CandidateGeo> {
  candidate: T;
  /** Distance au lieu de la mission (km) ; null si le candidat ou la mission n'a pas de lieu connu. */
  distanceKm: number | null;
}

export interface OutsideCandidate<T extends CandidateGeo = CandidateGeo> {
  candidate: T;
  distanceKm: number;
}

export interface EligibilityQuery {
  organisationId: string;
  /** Lieu de la mission. Obligatoire avec un périmètre ; facultatif sans (sert alors à afficher la distance). */
  center?: GeoPoint | null;
  /** Rayon en km, ou null pour « aucun périmètre » ou pour une recherche par départements. */
  radiusKm: number | null;
  /** Codes des départements à examiner (une région = ses départements, voir `departementsDeZones`). Exclusif avec `radiusKm`. */
  departements?: readonly string[] | null;
  /** Plafond éventuel fixé par l'organisation (null ou absent = pas de plafond). */
  maxRadiusKm?: number | null;
  /** Ne garder que les candidats disponibles (par défaut : oui). */
  onlyAvailable?: boolean;
}

export interface EligibilityResult<T extends CandidateGeo = CandidateGeo> {
  /** Candidats à examiner. Avec périmètre : du plus proche au plus éloigné. Sans : ordre d'entrée (le classement se fait ensuite, sur le parcours). */
  eligible: EligibleCandidate<T>[];
  /** Candidats hors du cercle, du plus proche au plus éloigné (pour proposer d'élargir). Toujours vide sans périmètre. */
  outside: OutsideCandidate<T>[];
  /** Candidats sans lieu connu : écartés avec un rayon ou des départements (on ne devine pas), examinés sans zone. */
  unknownLocation: number;
  /** Recherche par départements : candidats des AUTRES départements, regroupés, du plus fourni au moins fourni (pour proposer d'en ajouter un). */
  otherDepartements: { departement: string; count: number }[];
}

/** Rayons proposés dans l'interface. Une autre valeur reste possible. */
export const RADIUS_PRESETS_KM = [10, 20, 30, 40, 50] as const;
/** Paliers utilisés pour suggérer un élargissement. */
const WIDEN_STEPS_KM = [10, 20, 30, 40, 50, 75, 100, 150, 200];
/** Garde-fou contre une saisie absurde ; « aucun périmètre » se dit avec null, pas avec un très grand nombre. */
export const MAX_RADIUS_INPUT_KM = 1000;

const EARTH_RADIUS_KM = 6371.0088;

export function isValidPoint(p: GeoPoint | null | undefined): p is GeoPoint {
  return (
    !!p &&
    Number.isFinite(p.lat) &&
    Number.isFinite(p.lon) &&
    p.lat >= -90 &&
    p.lat <= 90 &&
    p.lon >= -180 &&
    p.lon <= 180
  );
}

const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Distance à vol d'oiseau en kilomètres (formule de haversine). */
export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  if (!isValidPoint(a) || !isValidPoint(b)) throw new RangeError("Coordonnées invalides.");
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

function checkRadius(radiusKm: number | null, maxRadiusKm: number | null | undefined): void {
  if (radiusKm === null) return;
  if (!Number.isFinite(radiusKm) || radiusKm <= 0 || radiusKm > MAX_RADIUS_INPUT_KM) {
    throw new RangeError(`Rayon invalide : indiquez entre 1 et ${MAX_RADIUS_INPUT_KM} km, ou aucun périmètre.`);
  }
  if (maxRadiusKm != null && radiusKm > maxRadiusKm) {
    throw new RangeError(`Rayon de ${radiusKm} km supérieur au plafond fixé par l'organisation (${maxRadiusKm} km).`);
  }
}

/**
 * Sépare les candidats de l'organisation en : à examiner, hors périmètre, sans lieu connu.
 * - un candidat d'une autre organisation n'est JAMAIS retourné ni compté ;
 * - un rayon invalide ou au-dessus du plafond lève une erreur au lieu d'être corrigé en silence ;
 * - sans périmètre, aucun candidat n'est écarté pour une raison de lieu.
 */
export function searchScope<T extends CandidateGeo>(
  candidates: readonly T[],
  query: EligibilityQuery,
): EligibilityResult<T> {
  const { organisationId, center = null, radiusKm, maxRadiusKm = null, onlyAvailable = true, departements = null } = query;

  if (!organisationId) throw new Error("Organisation obligatoire.");
  checkRadius(radiusKm, maxRadiusKm);
  let deptSet: Set<string> | null = null;
  if (departements !== null) {
    if (radiusKm !== null) throw new RangeError("Choisissez un rayon OU des départements, pas les deux.");
    if (!departements.length) throw new RangeError("Choisissez au moins un département ou une région.");
    for (const d of departements) if (!isDepartementCode(d)) throw new RangeError(`Département inconnu : ${d}`);
    deptSet = new Set(departements);
  }
  if (radiusKm !== null && !isValidPoint(center)) {
    throw new RangeError("Lieu de la mission invalide : obligatoire avec un périmètre.");
  }
  if (center !== null && !isValidPoint(center)) throw new RangeError("Lieu de la mission invalide.");

  const eligible: EligibleCandidate<T>[] = [];
  const outside: OutsideCandidate<T>[] = [];
  let unknownLocation = 0;
  const others = new Map<string, number>();

  for (const candidate of candidates) {
    if (candidate.organisationId !== organisationId) continue;
    if (onlyAvailable && !candidate.disponible) continue;
    const distanceKm = center && isValidPoint(candidate.point) ? haversineKm(center, candidate.point) : null;

    if (deptSet) {
      const dep = candidate.departement ?? null;
      if (!dep || !isDepartementCode(dep)) { unknownLocation++; continue; } // on ne devine pas
      if (deptSet.has(dep)) eligible.push({ candidate, distanceKm });
      else others.set(dep, (others.get(dep) ?? 0) + 1);
      continue;
    }

    if (!isValidPoint(candidate.point)) unknownLocation++;
    if (radiusKm === null) {
      eligible.push({ candidate, distanceKm });
    } else if (distanceKm === null) {
      continue; // lieu inconnu : on ne devine pas
    } else if (distanceKm <= radiusKm) {
      eligible.push({ candidate, distanceKm });
    } else {
      outside.push({ candidate, distanceKm });
    }
  }

  if (radiusKm !== null) eligible.sort((x, y) => (x.distanceKm as number) - (y.distanceKm as number));
  outside.sort((x, y) => x.distanceKm - y.distanceKm);
  const otherDepartements = [...others]
    .map(([departement, count]) => ({ departement, count }))
    .sort((a, b) => b.count - a.count || a.departement.localeCompare(b.departement));
  return { eligible, outside, unknownLocation, otherDepartements };
}

/** Candidats à examiner (raccourci de `searchScope`). */
export function filterEligible<T extends CandidateGeo>(
  candidates: readonly T[],
  query: EligibilityQuery,
): EligibleCandidate<T>[] {
  return searchScope(candidates, query).eligible;
}

/**
 * Plus petit palier « rond » qui fait entrer au moins un candidat de plus, avec le nombre gagné.
 * null s'il n'y a personne au-delà, ou si le plafond de l'organisation l'interdit.
 */
export function suggestWiderRadius(
  currentKm: number,
  outside: readonly { distanceKm: number }[],
  maxRadiusKm: number | null = null,
): { radiusKm: number; added: number } | null {
  if (!outside.length) return null;
  const nearest = Math.min(...outside.map((o) => o.distanceKm));
  let radiusKm = WIDEN_STEPS_KM.find((s) => s > currentKm && s >= nearest) ?? Math.ceil(nearest / 10) * 10;
  if (radiusKm > MAX_RADIUS_INPUT_KM) radiusKm = MAX_RADIUS_INPUT_KM;
  if (maxRadiusKm != null && radiusKm > maxRadiusKm) {
    if (nearest > maxRadiusKm) return null;
    radiusKm = maxRadiusKm;
  }
  const added = outside.filter((o) => o.distanceKm <= radiusKm).length;
  return added ? { radiusKm, added } : null;
}
