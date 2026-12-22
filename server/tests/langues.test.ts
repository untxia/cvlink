import { describe, expect, it } from "vitest";
import { detecterLangue, habilitationsDansTexte, lireCv, lireDemande, METIERS, metiersDansTexte, norm, preparerFiche } from "../src/agent/index.js";
import { genererCvs } from "./fixtures/generateur-cv.js";
import { genererCvsMonde, type CvMonde } from "./fixtures/generateur-cv-monde.js";

const aujourdHui = new Date("2026-12-22T12:00:00");
const cvs = genererCvsMonde(100);
const lus = cvs.map((c) => ({ c, p: lireCv(c.texte, { aujourdHui }) }));
function taux(nom: string, ok: (x: { c: CvMonde; p: ReturnType<typeof lireCv> }) => boolean) {
  const rates = lus.filter((x) => !ok(x));
  console.log(`${nom} : ${(100 * (1 - rates.length / lus.length)).toFixed(1)} %`, rates[0] ? `ex. ${JSON.stringify(rates[0].c.texte)} -> ${JSON.stringify({ ...rates[0].p, texte: "" })}` : "");
  return 1 - rates.length / lus.length;
}

describe("600 CV fictifs en six langues", () => {
  it("langue", () => expect(taux("Langue", ({ c, p }) => p.langue === c.langue)).toBeGreaterThanOrEqual(0.98));
  it("métier", () => expect(taux("Métier", ({ c, p }) => p.metiers[0]?.id === c.metier)).toBeGreaterThanOrEqual(0.97));
  it("années", () => expect(taux("Années", ({ c, p }) => Math.abs((p.metiers[0]?.annees ?? 0) - c.annees) <= 1)).toBeGreaterThanOrEqual(0.95));
  it("prénom", () => expect(taux("Prénom", ({ c, p }) => p.prenom === c.prenom)).toBeGreaterThanOrEqual(0.98));
  it("disponibilité", () => expect(taux("Dispo", ({ c, p }) => p.disponibilite.type === c.dispo)).toBeGreaterThanOrEqual(0.95));
  it("permis B", () => expect(taux("Permis", ({ c, p }) => p.permis.some((x) => x.categorie === "B") === c.permisB)).toBeGreaterThanOrEqual(0.98));
  it("aucune fuite dans la fiche, relecture demandée", () => {
    for (const { texte, secrets } of cvs) {
      const r = preparerFiche(texte, { aujourdHui });
      expect(r.ok, texte).toBe(true);
      if (!r.ok) continue;
      const f = " " + norm(JSON.stringify(r.fiche)).replace(/[^a-z0-9]+/g, " ") + " ";
      for (const s of secrets) expect(f.includes(" " + norm(s.replace(/ß/g, "ss")).replace(/[^a-z0-9]+/g, " ").trim() + " "), `${s} dans ${f}`).toBe(false);
      expect(r.fiche.alerte).toContain("relire");
    }
  });
});

it("les CV français restent reconnus comme français", () => {
  expect(genererCvs(300).filter((c) => detecterLangue(c.texte) !== "fr")).toEqual([]);
});
it("chaque appellation française du référentiel est reconnue, au singulier et au pluriel", () => {
  for (const m of METIERS) {
    expect(metiersDansTexte(m.termes[0]!).map((x) => x.id)).toContain(m.id);
    expect(metiersDansTexte(m.termes[0]!.replace(/^[a-z]+[^s ](?= |$)/, "$&s")).map((x) => x.id)).toContain(m.id);
  }
});
it.each([
  ["Nous cherchons 2 caristes CACES 3", "cariste", 0], ["2 soudeurs avec 3 ans d'expérience", "soudeur", 3],
  ["We need 3 forklift drivers with 2 years of experience, immediate start", "cariste", 2], ["Buscamos camareros con 1 año de experiencia", "serveur", 1],
  ["Wir suchen Schweißer ab sofort", "soudeur", 0], ["Cerchiamo saldatore TIG con 5 anni di esperienza", "soudeur", 5],
  ["Heftruckchauffeur gezocht, 2 jaar ervaring", "cariste", 2], ["Procuramos pedreiro com carta de condução B", "macon", 0],
])("demande : %s", (t, metier, xp) => {
  const d = lireDemande(t, { aujourdHui });
  expect(d.metiers).toEqual([metier]);
  expect(d.experienceMin).toBe(xp);
});
it("un certificat étranger n'est jamais un CACES ; un permis américain n'est jamais converti", () => {
  for (const t of ["Forklift licence", "OSHA forklift certified", "Carnet de carretillero", "Staplerschein", "Patentino del muletto"]) expect(habilitationsDansTexte(t).map((h) => h.id), t).toEqual(["chariot-etranger"]);
  expect(lireCv("John Doe\nTruck Driver\nWork Experience\n2019 - 2023 Truck Driver\nDriver's license Class C\nCDL Class A", { aujourdHui }).permis).toEqual([]);
});
it("date anglaise ambiguë : on ne devine pas", () => {
  expect(lireCv("Jane Roe\nWelder\nWork Experience\n2019 - 2023 Welder\nAvailable from 03/04/2027", { aujourdHui }).disponibilite.type).toBe("inconnue");
  expect(lireCv("Jane Roe\nWelder\nWork Experience\n2019 - 2023 Welder\nAvailable from 01/25/2027", { aujourdHui }).disponibilite.date).toBe("2027-01-25");
});
