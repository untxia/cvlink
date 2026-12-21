import { describe, expect, it } from "vitest";
import {
  ajusterPoids,
  exactitude,
  glossaireVersCarte,
  habilitationsDansTexte,
  lireCv,
  lireDemande,
  lirePeriode,
  metiersDansTexte,
  permisDansTexte,
  POIDS_DEFAUT,
  rechercher,
  reentrainer,
  SEUIL_VERIFICATION_AGENT,
  type CandidatAgent,
  type Exemple,
} from "../src/agent/index.js";
import { AUJOURDHUI, CAS, CVS } from "./fixtures/jeu-de-test.js";
import { readFileSync } from "node:fs";

const opts = { aujourdHui: AUJOURDHUI };
const candidats: CandidatAgent[] = Object.entries(CVS).map(([id, texte]) => {
  const profil = lireCv(texte, opts);
  return { id, prenom: profil.prenom || id, profil };
});

describe("lecture des périodes", () => {
  it.each([
    ["2019 – 2023 Cariste", 2019, 2023, false],
    ["sept. 2019 à aujourd'hui", 2019, 2026, true],
    ["03/2018 - 06/2020 Magasinier", 2018, 2020, false],
    ["Depuis 2021, agent logistique", 2021, 2026, true],
    ["De janvier 2015 au 12/2016", 2015, 2016, false],
  ])("%s", (ligne, d, f, enCours) => {
    const p = lirePeriode(ligne, AUJOURDHUI);
    expect(p?.debut.annee).toBe(d);
    expect(p?.fin.annee).toBe(f);
    expect(p?.enCours).toBe(enCours);
  });
  it("ignore une ligne sans période", () => {
    expect(lirePeriode("Titre professionnel obtenu", AUJOURDHUI)).toBeNull();
  });
});

describe("référentiel", () => {
  it("reconnaît les appellations, féminin compris, en gardant la plus longue", () => {
    expect(metiersDansTexte("Préparatrice de commandes").map((m) => m.id)).toEqual(["preparateur-commandes"]);
    expect(metiersDansTexte("Conductrice de ligne").map((m) => m.id)).toEqual(["operateur-ligne"]);
    expect(metiersDansTexte("Aide soignante en EHPAD").map((m) => m.id)).toEqual(["aide-soignant"]);
  });
  it("utilise le glossaire de la société", () => {
    const carte = glossaireVersCarte([{ a: "cariste", b: "pilote de chariot" }]);
    expect(metiersDansTexte("Pilote de chariot", carte).map((m) => m.id)).toEqual(["cariste"]);
  });
  it("lit les CACES, habilitations et permis", () => {
    const h = habilitationsDansTexte("CACES R489 catégories 1, 3 et 5\nHabilitation électrique B2V BR\nCACES R486 B\nSST").map((x) => x.id);
    expect(h).toEqual(expect.arrayContaining(["caces-r489-1", "caces-r489-3", "caces-r489-5", "hab-elec-b2v", "hab-elec-br", "caces-r486-b", "sst"]));
    expect(h).not.toContain("caces-r489-2");
    expect(permisDansTexte("Permis B, C et CE").map((p) => p.categorie)).toEqual(["B", "C", "CE"]);
  });
});

describe("lecture d'un CV par règles", () => {
  it("lit le CV fictif du dépôt : métiers, années, habilitations, coordonnées", () => {
    const p = lireCv(readFileSync(new URL("./fixtures/cv-brut-fictif.txt", import.meta.url), "utf8"), opts);
    expect(p.prenom).toBe("Karine");
    expect(p.contact.codePostal).toBe("64230");
    expect(p.metiers.map((m) => m.id)).toEqual(expect.arrayContaining(["cariste", "preparateur-commandes", "magasinier"]));
    expect(p.metiers.find((m) => m.id === "cariste")!.annees).toBeGreaterThan(4);
    expect(p.habilitations.map((h) => h.id)).toEqual(expect.arrayContaining(["caces-r489-1", "caces-r489-3", "caces-r489-5", "sst", "hab-elec-b0"]));
    expect(p.confiance).toBeGreaterThanOrEqual(SEUIL_VERIFICATION_AGENT);
  });
  it("calcule les années et la disponibilité", () => {
    const j = candidats.find((c) => c.id === "julien")!.profil;
    expect(j.metiers[0]!.id).toBe("cariste");
    expect(j.metiers[0]!.annees).toBeGreaterThan(5);
    expect(j.disponibilite.type).toBe("immediate");
    const k = candidats.find((c) => c.id === "karim")!.profil;
    expect(k.disponibilite).toMatchObject({ type: "date", date: "2027-01-05" });
  });
  it("ne gonfle pas l'expérience quand le CV ne donne que des années", () => {
    const t = candidats.find((c) => c.id === "thomas")!.profil; // 2017–2020 puis 2020–2026
    expect(t.annees_total).toBeGreaterThanOrEqual(9);
    expect(t.annees_total).toBeLessThan(9.2);
    expect(t.metiers[0]!.preuve).toBe("2020 – 2026 : Soudeur");
  });
  it("n'invente rien sur un CV pauvre : il part en vérification humaine", () => {
    const f = candidats.find((c) => c.id === "flou")!.profil;
    expect(f.metiers).toEqual([]);
    expect(f.confiance).toBeLessThan(SEUIL_VERIFICATION_AGENT);
  });
  it("relève les intitulés inconnus pour le glossaire", () => {
    const p = lireCv("Alex DUPONT\nEXPÉRIENCES\n2020 - 2024 Pilote de chariot tridirectionnel\nStockage grande hauteur.", opts);
    expect(p.intitulesInconnus).toContain("Pilote de chariot tridirectionnel");
  });
});

describe("lecture d'une demande", () => {
  it("lit métier, habilitation, expérience et début", () => {
    const d = lireDemande("Soudeur TIG, CACES 1, 3 ans d'expérience minimum, début le 10/01/2027", opts);
    expect(d.metiers).toEqual(["soudeur"]);
    expect(d.habilitations).toEqual(["caces-r489-1"]);
    expect(d.experienceMin).toBe(3);
    expect(d.debut).toEqual({ type: "date", date: "2027-01-10" });
  });
  it("comprend un début immédiat", () => {
    expect(lireDemande("Cariste dès que possible", opts).debut.type).toBe("immediate");
    expect(lireDemande("Cariste, début lundi", opts).debut.type).toBe("immediate");
  });
});

describe("jeu d'essai : propositions de l'agent", () => {
  it.each(CAS.map((c) => [c.nom, c] as const))("%s", (_nom, cas) => {
    const res = rechercher(lireDemande(cas.demande, opts), candidats, opts);
    const ids = res.propositions.map((p) => p.id);
    for (const a of cas.attendus) expect(ids, `attendu : ${a}`).toContain(a);
    for (const x of cas.exclus) expect(ids, `exclu : ${x}`).not.toContain(x);
    if (cas.premier) expect(ids[0]).toBe(cas.premier);
    expect(ids.length).toBeLessThanOrEqual(5);
    expect(ids).not.toContain("flou");
  });

  it("donne des critères prouvés et une adéquation cohérente", () => {
    const res = rechercher(lireDemande("Cariste CACES 3, début lundi", opts), candidats, opts);
    const j = res.propositions.find((p) => p.id === "julien")!;
    expect(j.adequation).toBe("Forte");
    expect(j.criteres.find((c) => c.critere.startsWith("CACES 3"))).toMatchObject({ statut: "oui" });
    expect(j.raison).toMatch(/Cariste/);
    const ines = res.propositions.find((p) => p.id === "ines");
    if (ines) {
      expect(ines.adequation).toBe("Possible");
      expect(ines.criteres.find((c) => c.critere.startsWith("CACES 3"))).toMatchObject({ statut: "a_confirmer", preuve: "absent du CV" });
    }
  });

  it("un critère à « non » interdit l'adéquation Forte", () => {
    const res = rechercher(lireDemande("Technicien de maintenance, début le 20/12/2026", opts), candidats, opts);
    const k = res.propositions.find((p) => p.id === "karim")!;
    expect(k.criteres.some((c) => c.statut === "non")).toBe(true);
    expect(k.adequation).toBe("Possible");
  });

  it("propose une équivalence quand il s'appuie sur un métier voisin", () => {
    const res = rechercher(lireDemande("Magasinier", opts), candidats, opts);
    expect(res.equivalencesProposees.length).toBeGreaterThan(0);
  });

  it("répond zéro profil plutôt que d'inventer", () => {
    const res = rechercher(lireDemande("Pilote de ligne aérienne Airbus A320", opts), candidats, opts);
    expect(res.propositions.filter((p) => p.adequation === "Forte")).toEqual([]);
  });

  it("une équivalence validée entre deux métiers connus compte vraiment, et reste visible", () => {
    const g = [{ a: "cariste", b: "préparateur de commandes" }];
    const p = rechercher(lireDemande("Cariste", opts), candidats, { ...opts, glossaire: g }).propositions.find((x) => x.id === "ines")!;
    expect(p.criteres[0]).toMatchObject({ statut: "oui" });
    expect(p.criteres[0]!.preuve).toMatch(/^équivalence validée/);
    expect(p.raison).toMatch(/Préparateur de commandes/);
  });

  it("le glossaire validé élargit la recherche", () => {
    const sans = rechercher(lireDemande("Pilote de chariot", opts), candidats, opts);
    const avec = rechercher(lireDemande("Pilote de chariot", { ...opts, glossaire: glossaireVersCarte([{ a: "pilote de chariot", b: "cariste" }]) }), candidats,
      { ...opts, glossaire: [{ a: "pilote de chariot", b: "cariste" }] });
    expect(avec.propositions[0]?.id).toBe("julien");
    expect(avec.propositions[0]?.adequation).toBe("Forte");
    expect(sans.propositions.find((p) => p.id === "julien")?.adequation).not.toBe("Forte");
  });
});

describe("apprentissage", () => {
  const res = rechercher(lireDemande("Magasinier", opts), candidats, opts);
  const garde = res.propositions.find((p) => p.id === "ines")!.caracteristiques;
  const retire = res.propositions.find((p) => p.id === "julien")!.caracteristiques;

  it("ajuste les poids dans le sens des décisions du recruteur", () => {
    const exemples: Exemple[] = Array.from({ length: 20 }, (_, i) => ({ caracteristiques: i % 2 ? garde : retire, garde: i % 2 === 1 }));
    const p = ajusterPoids(POIDS_DEFAUT, exemples);
    expect(exactitude(p, exemples)).toBeGreaterThanOrEqual(exactitude(POIDS_DEFAUT, exemples));
  });

  it("n'est pas mis en service avec trop peu de décisions", () => {
    const r = reentrainer(POIDS_DEFAUT, [{ caracteristiques: garde, garde: true }]);
    expect(r.misEnService).toBe(false);
    expect(r.poids).toEqual(POIDS_DEFAUT);
  });

  it("n'adopte un nouveau tri que s'il fait au moins aussi bien", () => {
    const exemples: Exemple[] = Array.from({ length: 45 }, (_, i) => ({ caracteristiques: i % 2 ? garde : retire, garde: i % 2 === 1 }));
    const r = reentrainer(POIDS_DEFAUT, exemples);
    expect(r.apres).toBeGreaterThanOrEqual(r.avant);
    expect(r.misEnService).toBe(true);
  });
});
