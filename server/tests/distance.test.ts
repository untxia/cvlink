import { describe, expect, it } from "vitest";
import {
  filterEligible,
  haversineKm,
  isValidPoint,
  searchScope,
  suggestWiderRadius,
  type CandidateGeo,
} from "../src/distance.js";
import { DEPARTEMENTS, REGIONS, departementLabel, departementsDeZones, isDepartementCode } from "../src/departements.js";

const PAU = { lat: 43.2951, lon: -0.3708 };
const LESCAR = { lat: 43.3333, lon: -0.4333 }; // ~ 7 km de Pau
const TARBES = { lat: 43.2328, lon: 0.0781 }; // ~ 37 km de Pau
const BORDEAUX = { lat: 44.8378, lon: -0.5792 }; // ~ 170 km de Pau

const cand = (id: string, org: string, point: CandidateGeo["point"], disponible = true): CandidateGeo => ({
  id,
  organisationId: org,
  point,
  disponible,
});

describe("haversineKm", () => {
  it("vaut 0 pour le même point", () => {
    expect(haversineKm(PAU, PAU)).toBe(0);
  });
  it("donne des distances réalistes", () => {
    expect(haversineKm(PAU, LESCAR)).toBeGreaterThan(5);
    expect(haversineKm(PAU, LESCAR)).toBeLessThan(9);
    expect(haversineKm(PAU, TARBES)).toBeGreaterThan(33);
    expect(haversineKm(PAU, TARBES)).toBeLessThan(41);
    expect(haversineKm(PAU, BORDEAUX)).toBeGreaterThan(160);
    expect(haversineKm(PAU, BORDEAUX)).toBeLessThan(180);
  });
  it("est symétrique", () => {
    expect(haversineKm(PAU, TARBES)).toBeCloseTo(haversineKm(TARBES, PAU), 9);
  });
  it("refuse des coordonnées invalides", () => {
    expect(() => haversineKm({ lat: 95, lon: 0 }, PAU)).toThrow(RangeError);
    expect(() => haversineKm({ lat: Number.NaN, lon: 0 }, PAU)).toThrow(RangeError);
  });
});

describe("isValidPoint", () => {
  it("rejette null, NaN et hors bornes", () => {
    expect(isValidPoint(null)).toBe(false);
    expect(isValidPoint({ lat: 0, lon: 181 })).toBe(false);
    expect(isValidPoint({ lat: 43, lon: -0.3 })).toBe(true);
  });
});

describe("filterEligible", () => {
  const base = { organisationId: "org-A", center: PAU, radiusKm: 20 };

  it("garde seulement les candidats du rayon, du plus proche au plus éloigné", () => {
    const res = filterEligible(
      [cand("tarbes", "org-A", TARBES), cand("lescar", "org-A", LESCAR), cand("pau", "org-A", PAU)],
      base,
    );
    expect(res.map((r) => r.candidate.id)).toEqual(["pau", "lescar"]);
  });

  it("ne retourne JAMAIS un candidat d'une autre organisation", () => {
    const res = filterEligible([cand("autre", "org-B", PAU), cand("mien", "org-A", PAU)], base);
    expect(res.map((r) => r.candidate.id)).toEqual(["mien"]);
  });

  it("exclut les indisponibles (par défaut) et les inclut sur demande", () => {
    const list = [cand("dispo", "org-A", PAU), cand("pris", "org-A", LESCAR, false)];
    expect(filterEligible(list, base).map((r) => r.candidate.id)).toEqual(["dispo"]);
    expect(filterEligible(list, { ...base, onlyAvailable: false }).map((r) => r.candidate.id)).toEqual([
      "dispo",
      "pris",
    ]);
  });

  it("exclut les candidats sans coordonnées valides, sans deviner", () => {
    const res = filterEligible(
      [cand("inconnu", "org-A", null), cand("faux", "org-A", { lat: 999, lon: 0 }), cand("ok", "org-A", PAU)],
      base,
    );
    expect(res.map((r) => r.candidate.id)).toEqual(["ok"]);
  });

  it("accepte le rayon choisi par le recruteur (10 à 50 km ou autre) sans plafond par défaut", () => {
    const list = [cand("pau", "org-A", PAU), cand("tarbes", "org-A", TARBES), cand("bordeaux", "org-A", BORDEAUX)];
    expect(filterEligible(list, { ...base, radiusKm: 10 }).map((r) => r.candidate.id)).toEqual(["pau"]);
    expect(filterEligible(list, { ...base, radiusKm: 40 }).map((r) => r.candidate.id)).toEqual(["pau", "tarbes"]);
    expect(filterEligible(list, { ...base, radiusKm: 200 }).map((r) => r.candidate.id)).toEqual(["pau", "tarbes", "bordeaux"]);
  });

  it("refuse un rayon au-dessus du plafond de l'organisation au lieu de le corriger en silence", () => {
    expect(() => filterEligible([], { ...base, radiusKm: 50, maxRadiusKm: 40 })).toThrow(RangeError);
    expect(() => filterEligible([], { ...base, radiusKm: 50, maxRadiusKm: 60 })).not.toThrow();
  });

  it.each([0, -5, 1001, Number.NaN, Number.POSITIVE_INFINITY])("refuse un rayon invalide : %s", (radiusKm) => {
    expect(() => filterEligible([], { ...base, radiusKm })).toThrow(RangeError);
  });

  it("exige une organisation", () => {
    expect(() => filterEligible([], { ...base, organisationId: "" })).toThrow();
  });

  it("zéro résultat est une réponse valide", () => {
    expect(filterEligible([cand("loin", "org-A", BORDEAUX)], base)).toEqual([]);
  });
});

describe("searchScope — sans périmètre", () => {
  const list = [
    cand("bordeaux", "org-A", BORDEAUX),
    cand("inconnu", "org-A", null),
    cand("pau", "org-A", PAU),
    cand("autre", "org-B", PAU),
  ];

  it("examine tous les candidats de l'organisation, même loin ou sans lieu connu", () => {
    const res = searchScope(list, { organisationId: "org-A", center: PAU, radiusKm: null });
    expect(res.eligible.map((r) => r.candidate.id)).toEqual(["bordeaux", "inconnu", "pau"]);
    expect(res.outside).toEqual([]);
    expect(res.unknownLocation).toBe(1);
  });

  it("garde l'ordre d'entrée : la distance n'entre pas dans le classement, elle est seulement calculée", () => {
    const res = searchScope(list, { organisationId: "org-A", center: PAU, radiusKm: null });
    const bx = res.eligible.find((r) => r.candidate.id === "bordeaux");
    expect(bx?.distanceKm).toBeGreaterThan(160);
    expect(res.eligible.find((r) => r.candidate.id === "inconnu")?.distanceKm).toBeNull();
  });

  it("fonctionne sans lieu de mission (distance non calculée)", () => {
    const res = searchScope(list, { organisationId: "org-A", radiusKm: null });
    expect(res.eligible).toHaveLength(3);
    expect(res.eligible.every((r) => r.distanceKm === null)).toBe(true);
  });

  it("ne mélange jamais les organisations, même sans périmètre", () => {
    const res = searchScope(list, { organisationId: "org-B", radiusKm: null });
    expect(res.eligible.map((r) => r.candidate.id)).toEqual(["autre"]);
  });

  it("exige un lieu de mission quand un périmètre est choisi", () => {
    expect(() => searchScope(list, { organisationId: "org-A", radiusKm: 20 })).toThrow(RangeError);
  });

  it("ignore le plafond de l'organisation quand aucun périmètre n'est choisi", () => {
    expect(() => searchScope(list, { organisationId: "org-A", radiusKm: null, maxRadiusKm: 20 })).not.toThrow();
  });
});

describe("searchScope — avec périmètre", () => {
  it("liste les candidats hors du cercle, du plus proche au plus éloigné, et compte les lieux inconnus", () => {
    const res = searchScope(
      [cand("bordeaux", "org-A", BORDEAUX), cand("tarbes", "org-A", TARBES), cand("pau", "org-A", PAU), cand("x", "org-A", null)],
      { organisationId: "org-A", center: PAU, radiusKm: 20 },
    );
    expect(res.eligible.map((r) => r.candidate.id)).toEqual(["pau"]);
    expect(res.outside.map((r) => r.candidate.id)).toEqual(["tarbes", "bordeaux"]);
    expect(res.unknownLocation).toBe(1);
  });
});

describe("suggestWiderRadius", () => {
  it("propose le plus petit palier qui fait entrer quelqu'un", () => {
    expect(suggestWiderRadius(20, [{ distanceKm: 37 }, { distanceKm: 170 }])).toEqual({ radiusKm: 40, added: 1 });
    expect(suggestWiderRadius(20, [{ distanceKm: 23 }, { distanceKm: 28 }])).toEqual({ radiusKm: 30, added: 2 });
  });
  it("arrondit au-delà des paliers", () => {
    expect(suggestWiderRadius(50, [{ distanceKm: 431 }])).toEqual({ radiusKm: 440, added: 1 });
  });
  it("ne propose rien s'il n'y a personne au-delà", () => {
    expect(suggestWiderRadius(20, [])).toBeNull();
  });
  it("respecte le plafond de l'organisation", () => {
    expect(suggestWiderRadius(20, [{ distanceKm: 37 }], 30)).toBeNull();
    expect(suggestWiderRadius(20, [{ distanceKm: 26 }, { distanceKm: 37 }], 30)).toEqual({ radiusKm: 30, added: 1 });
  });
});

describe("searchScope — par départements ou régions", () => {
  const dcand = (id: string, departement: string | null, org = "org-A", point: CandidateGeo["point"] = null): CandidateGeo => ({
    id, organisationId: org, point, disponible: true, departement,
  });
  const list = [
    dcand("pau", "64", "org-A", PAU),
    dcand("tarbes", "65", "org-A", TARBES),
    dcand("bordeaux", "33", "org-A", BORDEAUX),
    dcand("bayonne", "64"),
    dcand("mont", "40"),
    dcand("dax", "40"),
    dcand("inconnu", null),
    dcand("autre-org", "64", "org-B"),
  ];

  it("ne garde que les candidats des départements choisis", () => {
    const res = searchScope(list, { organisationId: "org-A", radiusKm: null, departements: ["64"] });
    expect(res.eligible.map((r) => r.candidate.id)).toEqual(["pau", "bayonne"]);
  });

  it("accepte plusieurs départements", () => {
    const res = searchScope(list, { organisationId: "org-A", radiusKm: null, departements: ["64", "65"] });
    expect(res.eligible.map((r) => r.candidate.id)).toEqual(["pau", "tarbes", "bayonne"]);
  });

  it("une région = tous ses départements", () => {
    const deps = departementsDeZones([{ region: "Nouvelle-Aquitaine" }]);
    expect(deps).toContain("64");
    expect(deps).toContain("33");
    expect(deps).not.toContain("65");
    const res = searchScope(list, { organisationId: "org-A", radiusKm: null, departements: deps });
    expect(res.eligible.map((r) => r.candidate.id)).toEqual(["pau", "bordeaux", "bayonne", "mont", "dax"]);
  });

  it("écarte et compte les candidats sans département connu, sans deviner", () => {
    const res = searchScope(list, { organisationId: "org-A", radiusKm: null, departements: ["64"] });
    expect(res.unknownLocation).toBe(1);
  });

  it("liste les autres départements, du plus fourni au moins fourni, pour proposer d'en ajouter", () => {
    const res = searchScope(list, { organisationId: "org-A", radiusKm: null, departements: ["64"] });
    expect(res.otherDepartements).toEqual([
      { departement: "40", count: 2 },
      { departement: "33", count: 1 },
      { departement: "65", count: 1 },
    ]);
  });

  it("calcule la distance pour l'afficher si le lieu de la mission est connu", () => {
    const res = searchScope(list, { organisationId: "org-A", center: PAU, radiusKm: null, departements: ["64"] });
    expect(res.eligible.find((r) => r.candidate.id === "pau")?.distanceKm).toBe(0);
    expect(res.eligible.find((r) => r.candidate.id === "bayonne")?.distanceKm).toBeNull();
  });

  it("ne mélange jamais les organisations", () => {
    const res = searchScope(list, { organisationId: "org-B", radiusKm: null, departements: ["64"] });
    expect(res.eligible.map((r) => r.candidate.id)).toEqual(["autre-org"]);
  });

  it("refuse un rayon ET des départements, une liste vide ou un code inconnu", () => {
    expect(() => searchScope(list, { organisationId: "org-A", center: PAU, radiusKm: 20, departements: ["64"] })).toThrow(RangeError);
    expect(() => searchScope(list, { organisationId: "org-A", radiusKm: null, departements: [] })).toThrow(RangeError);
    expect(() => searchScope(list, { organisationId: "org-A", radiusKm: null, departements: ["99"] })).toThrow(RangeError);
  });
});

describe("départements et régions", () => {
  it("couvre les 101 départements, chacun dans une seule région", () => {
    expect(Object.keys(DEPARTEMENTS)).toHaveLength(101);
    const all = Object.values(REGIONS).flat();
    expect(all).toHaveLength(101);
    expect(new Set(all).size).toBe(101);
    for (const d of all) expect(isDepartementCode(d)).toBe(true);
  });
  it("donne un libellé lisible", () => {
    expect(departementLabel("17")).toBe("Charente-Maritime (17)");
    expect(departementLabel("2A")).toBe("Corse-du-Sud (2A)");
  });
  it("refuse une région inconnue", () => {
    expect(() => departementsDeZones([{ region: "Atlantide" }])).toThrow(RangeError);
  });
});
