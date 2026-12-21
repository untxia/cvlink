import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { preparerFiche } from "../src/agent/index.js";
import { AUJOURDHUI } from "./fixtures/jeu-de-test.js";

const MARC = `Marc LEFEBVRE
14 rue des Tilleuls, 17100 Saintes
06 00 00 00 00 · marc.lefebvre@exemple.fr
Né le 12/03/1988 · Marié, 2 enfants

CARISTE – PRÉPARATEUR DE COMMANDES

EXPÉRIENCES
Mars 2021 – Septembre 2026 : Cariste, Établissements Duval Logistique (Saintes)
Réception de marchandises, stockage en rack. Responsable du quai Duval à Saintes.
2017 – 2021 : Préparateur de commandes, Aquitaine Frais SA (Cognac)
Prélèvement de produits frais, 150 lignes par heure.
2014 – 2017 : Manutentionnaire en intérim (Royan)

FORMATION ET HABILITATIONS
CACES 1, 3 et 5 (renouvelés en 2024) · SST · Permis B
Disponible sous une semaine.`;

describe("préparation de la fiche par règles", () => {
  it("garde le parcours et retire tout ce qui identifie", () => {
    const r = preparerFiche(MARC, { aujourdHui: AUJOURDHUI });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.fiche).toMatchObject({ prenom: "Marc", poste: "Cariste", dispo: "Sous 1 semaine" });
    expect(r.fiche.competences).toEqual(expect.arrayContaining(["CACES 1", "CACES 3", "CACES 5"]));
    expect(r.fiche.experiences.map((e) => e[1])).toEqual(["Cariste", "Préparateur de commandes", "Manutentionnaire"]);
    expect(r.fiche.experiences[0]![2]).toContain("Réception de marchandises");
    expect(JSON.stringify(r.fiche)).not.toMatch(/lefebvre|duval|aquitaine|saintes|cognac|royan|tilleuls|17100|06 00|@|1988|mari[ée]/i);
  });
  it("ne laisse rien fuiter du CV brut fictif", () => {
    const r = preparerFiche(readFileSync(new URL("./fixtures/cv-brut-fictif.txt", import.meta.url), "utf8"), { aujourdHui: AUJOURDHUI });
    expect(r.ok).toBe(true);
    if (r.ok) expect(JSON.stringify(r.fiche)).not.toMatch(/dubois|lacoste|leroy|merlin|manpower|carrefour|lescar|64230|@|1988|tarbes/i);
  });
  it("compare au besoin du client", () => {
    const r = preparerFiche(MARC, { besoin: "Cariste CACES 3, permis CE", aujourdHui: AUJOURDHUI });
    expect(r.ok && r.fiche.alerte).toMatch(/Permis CE/);
  });
  it("refuse un texte sans prénom ni métier au lieu d'inventer", () => {
    expect(preparerFiche("je cherche du travail, je suis motivé et ponctuel").ok).toBe(false);
  });
});
