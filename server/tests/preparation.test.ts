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
  const dure = (t: string) => { const r = preparerFiche(t, { aujourdHui: AUJOURDHUI }); return r.ok ? r.fiche : null; };
  it("« MARTIN Sophie » : montre Sophie, jamais le nom de famille", () => {
    const f = dure("MARTIN Sophie\n25 ans\nSoudeuse\nExpériences\n2019 - 2023 Soudeuse");
    expect(f?.prenom).toBe("Sophie");
    expect(JSON.stringify(f)).not.toMatch(/martin/i);
  });
  it("signale un ordre prénom/nom impossible à deviner", () => {
    expect(dure("MARTIN SOPHIE\nSoudeuse\nExpériences\n2019 - 2023 Soudeuse")?.alerte).toMatch(/prénom/);
  });
  it("retire employeurs et personnes glissés dans les missions, même sans majuscule", () => {
    const f = dure("Jean de la Fontaine\nMES EXPERIENCES\n2020 - 2024 Cariste a la clinique belharra\nTravail chez Michelin avec M. Etcheberry, livraison pour Danone à Pau.\nsoins aux patients de belharra\nContact : Sylvie Martin.");
    expect(f?.prenom).toBe("Jean");
    expect(JSON.stringify(f)).not.toMatch(/michelin|etcheberry|danone|pau\b|sylvie|belharra|fontaine/i);
  });
  it("ne compte pas un CACES périmé", () => {
    expect(dure("Paul Durand\nCariste\nCACES 3 périmé\nCACES 1")?.competences).toEqual(["CACES 1"]);
  });
});
