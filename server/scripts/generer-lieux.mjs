// Fabrique app/lieux.js (villes et pays du monde, recherche hors ligne) et la migration des pays.
// Données : GeoNames (CC BY 4.0), via le paquet Python geonamescache 3.0.2.
// Usage : node scripts/generer-lieux.mjs <dossier contenant countries.json et cities15000.json>
import { readFileSync, writeFileSync } from "node:fs";
const dir = process.argv[2];
if (!dir) throw new Error("Indiquez le dossier des fichiers GeoNames.");
const lire = (f) => JSON.parse(readFileSync(`${dir}/${f}`, "utf8"));
const pays = Object.values(lire("countries.json")), villes = Object.values(lire("cities15000.json"));
const noms = new Intl.DisplayNames("fr", { type: "region" });
// Noms français courants, gardés seulement s'ils figurent bien parmi les noms GeoNames de la ville.
const FR = ("Bruxelles Anvers Gand Louvain Londres Édimbourg Cantorbéry Douvres Genève Zurich Bâle Berne Lucerne Lisbonne Porto Madrid Barcelone Séville Valence Saragosse " +
  "Saint-Sébastien Pampelune Grenade Cordoue Cologne Munich Hambourg Francfort Nuremberg Dresde Brême Mayence Trèves Aix-la-Chapelle Fribourg Sarrebruck Vienne Salzbourg " +
  "Milan Rome Naples Venise Florence Gênes Turin Bologne Vérone Padoue Pérouse La%Haye Copenhague Varsovie Cracovie Prague Athènes Thessalonique Bucarest Belgrade Moscou " +
  "Saint-Pétersbourg Kiev Le%Caire Alexandrie Alger Tunis Tanger Marrakech Fès Casablanca Damas Jérusalem Beyrouth Bagdad Téhéran Koweït Doubaï Riyad La%Mecque Pékin Canton " +
  "Tokyo Séoul Singapour Mexico La%Havane La%Nouvelle-Orléans Philadelphie Montréal Québec Le%Cap Hô-Chi-Minh-Ville Hanoï Bombay Calcutta Istanbul Bilbao Luxembourg Plzen Gdansk Dantzig").split(" ").map((x) => x.replace("%", " "));
const n = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const alias = new Map();
for (const f of FR) {
  const c = villes.filter((v) => [v.name, ...v.alternatenames].some((a) => n(a) === n(f))).sort((a, b) => b.population - a.population)[0];
  if (c && n(c.name) !== n(f)) alias.set(c.geonameid, f);
  if (!c) console.warn("Nom français introuvable :", f);
}
const net = (s) => s.replace(/[|\n\r\\`]/g, " ").trim();
const lignes = villes.sort((a, b) => b.population - a.population)
  .map((v) => [net(v.name), v.countrycode, +v.latitude.toFixed(3), +v.longitude.toFixed(3), alias.get(v.geonameid) ?? ""].join("|").replace(/\|$/, ""));
// Outre-mer : ces territoires sont déjà des départements français dans CVlink.
const DOM = new Set(["GP", "MQ", "GF", "RE", "YT"]);
const retenus = pays.filter((p) => /^[A-Z]{2}$/.test(p.iso) && noms.of(p.iso) !== p.iso && !["AN", "CS"].includes(p.iso));
const listePays = retenus.filter((p) => !DOM.has(p.iso)).map((p) => [p.iso, noms.of(p.iso)]).sort((a, b) => a[1].localeCompare(b[1], "fr"));
writeFileSync(new URL("../../app/lieux.js", import.meta.url),
  `/* Villes de plus de 15 000 habitants, triées par population. Source : GeoNames (geonames.org), CC BY 4.0. Fichier généré : server/scripts/generer-lieux.mjs */\n` +
  `window.CVLINK_PAYS=${JSON.stringify(listePays)};\nwindow.CVLINK_VILLES=${JSON.stringify(lignes.join("\n"))};\n`);
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const lignesSql = retenus.map((p) => {
  const lang = (p.languages || "").split(",")[0].split("-")[0].toLowerCase();
  const devise = /^[A-Z]{3}$/.test(p.currencycode) ? q(p.currencycode) : "null";
  return `  (${q(p.iso)}, ${q(noms.of(p.iso))}, ${q(p.name)}, ${devise}, ${/^[a-z]{2,3}$/.test(lang) ? q(lang) : "null"})`;
});
writeFileSync(new URL("../../supabase/migrations/20261222000200_pays.sql", import.meta.url),
  `-- Pays du monde (GeoNames, CC BY 4.0). Fichier généré : server/scripts/generer-lieux.mjs\ninsert into public.pays (code, nom_fr, nom_en, devise, langue) values\n${lignesSql.join(",\n")}\non conflict (code) do update set nom_fr = excluded.nom_fr, nom_en = excluded.nom_en, devise = excluded.devise, langue = excluded.langue;\n`);
console.log(`${lignes.length} villes, ${listePays.length} pays (page), ${lignesSql.length} pays (base), ${alias.size} noms français`);
