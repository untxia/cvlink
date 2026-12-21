import { describe, expect, it } from "vitest";
import { lireCv, norm, preparerFiche } from "../src/agent/index.js";
import { genererCvs } from "./fixtures/generateur-cv.js";
import { AUJOURDHUI } from "./fixtures/jeu-de-test.js";

const cvs = genererCvs(1000);
const lus = cvs.map((c) => ({ c, p: lireCv(c.texte, { aujourdHui: AUJOURDHUI }) }));
const taux = (nom: string, ok: (x: (typeof lus)[number]) => boolean) => {
  const rates = lus.filter((x) => !ok(x));
  const t = 1 - rates.length / lus.length;
  console.log(`${nom} : ${(t * 100).toFixed(1)} %`);
  if (rates[0] && process.env.DETAIL) console.log(rates[0].c.texte, "\n→", JSON.stringify({ ...rates[0].p, texte: undefined }));
  return t;
};

describe("bibliothèque de 1000 CV fictifs", () => {
  it("retrouve le métier principal", () => expect(taux("Métier", (x) => x.p.metiers.some((m) => m.id === x.c.metier && m.annees > 0))).toBeGreaterThanOrEqual(0.98));
  it("calcule les années à un an près, sans les gonfler", () => expect(taux("Années", (x) => {
    const a = x.p.metiers.find((m) => m.id === x.c.metier)?.annees ?? -9;
    return a >= x.c.annees - 1 && a <= x.c.annees + 0.2;
  })).toBeGreaterThanOrEqual(0.98));
  it("trouve exactement les habilitations", () => expect(taux("Habilitations", (x) =>
    JSON.stringify(x.p.habilitations.map((h) => h.id).sort()) === JSON.stringify([...x.c.habilitations].sort()))).toBeGreaterThanOrEqual(0.98));
  it("lit la disponibilité", () => expect(taux("Disponibilité", (x) => x.p.disponibilite.type === x.c.dispo)).toBeGreaterThanOrEqual(0.98));
  it("lit le prénom", () => expect(taux("Prénom", (x) => x.p.prenom === x.c.prenom)).toBeGreaterThanOrEqual(0.98));
  it("ne laisse fuiter AUCUNE donnée personnelle dans la fiche (tolérance zéro)", () => {
    const fuites: string[] = [];
    let faites = 0;
    for (const { texte, secrets } of cvs) {
      const r = preparerFiche(texte, { aujourdHui: AUJOURDHUI });
      if (!r.ok) continue;
      faites++;
      const f = norm(JSON.stringify(r.fiche));
      for (const s of secrets) if (f.includes(norm(s))) fuites.push(`${s} → ${JSON.stringify(r.fiche)}`);
    }
    console.log(`Fiches préparées : ${faites}/1000, fuites : ${fuites.length}`);
    expect(fuites.slice(0, 3)).toEqual([]);
    expect(faites).toBeGreaterThanOrEqual(980);
  });
});
