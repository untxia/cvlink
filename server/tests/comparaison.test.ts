import { describe, expect, it } from "vitest";
import { comparer, lireCv, lireDemande, type CandidatAgent } from "../src/agent/index.js";

const aujourdHui = new Date("2026-12-22T12:00:00");
const cand = (id: string, prenom: string, texte: string): CandidatAgent => ({ id, prenom, profil: lireCv(texte, { aujourdHui }) });
const C = [
  cand("a", "Julien", "Cariste\nExpériences\n2018 - 2025 Cariste\nCompétences\nCACES 1 et 3\nDisponible immédiatement"),
  cand("b", "Inès", "Magasinière\nExpériences\n2022 - 2025 Magasinière\nDisponible immédiatement"),
  cand("c", "Paul", "Comptable\nExpériences\n2015 - 2025 Comptable\nDisponible immédiatement"),
];
const comp = (t: string, l = C) => comparer(lireDemande(t, { aujourdHui }), l, { aujourdHui });

describe("comparaison par l'agent", () => {
  it("garde l'ordre des colonnes et donne un avis pour chacun, même hors sujet", () => {
    const r = comp("Cariste CACES 3, 2 ans d'expérience, début immédiat");
    expect(r.avis.map((a) => a.id)).toEqual(["a", "b", "c"]);
    expect(r.avis.map((a) => a.correspond)).toEqual([true, true, false]);
    expect(r.avis[0]!.criteres.every((c) => c.statut === "oui")).toBe(true);
    expect(r.avis[0]!.questions).toEqual([]);
    expect(r.avis[1]!.questions.join(" ")).toMatch(/CACES 3 : l'avez-vous/);
    expect(r.avis[2]!.caracteristiques).toBeNull();
    expect(r.resume).toHaveLength(3);
    expect(r.resume[0]).toBe("Julien a tout ce qui est demandé, preuves au CV.");
    expect(r.resume[2]).toMatch(/^Paul : parcours sans rapport/);
  });
  it("ne désigne pas de gagnant et ne tranche pas à la place du recruteur", () => {
    expect(comp("Cariste CACES 3").resume.join(" ")).not.toMatch(/meilleur|recommand|choisi|gagn|score/i);
  });
  it("distingue deux personnes du même prénom", () => {
    const r = comp("Cariste CACES 3", [C[1]!, cand("d", "Inès", "Cariste\n2020 - 2025 Cariste\nCACES 3")]);
    expect(r.resume.join(" ")).toMatch(/Inès \(cariste\)/);
    expect(r.resume.join(" ")).toMatch(/Inès \(magasinier\)/);
  });
  it("métier inconnu : le dit, sans inventer", () => {
    const r = comp("Dompteur de licornes");
    expect(r.comprise).toBe(false);
    expect(r.resume).toHaveLength(1);
  });
  it("compare plus de cinq profils sans en oublier", () => {
    const l = Array.from({ length: 8 }, (_, i) => ({ ...C[0]!, id: `x${i}` }));
    expect(comp("Cariste", l).avis.filter((a) => a.correspond)).toHaveLength(8);
  });
  it("comprend un besoin écrit dans une autre langue", () => expect(comp("We need a forklift driver, immediate start").avis[0]!.correspond).toBe(true));
});
