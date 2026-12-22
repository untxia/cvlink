// Compile la fonction Supabase `api` en un seul fichier. Les bibliothèques restent des dépendances npm, versions figées.
import { build } from "esbuild";
import { readFileSync } from "node:fs";
const verrou = JSON.parse(readFileSync(new URL("../package-lock.json", import.meta.url), "utf8")).packages;
const libs = ["unpdf", "node-html-parser", "fflate", "postal-mime", "zod", "@supabase/supabase-js"];
const npm = { name: "npm", setup(b) {
  b.onResolve({ filter: /^[^./]/ }, (a) => {
    if (a.kind === "entry-point") return null;
    if (!libs.includes(a.path)) throw new Error(`Dépendance non prévue : ${a.path}`);
    return { path: `npm:${a.path}@${verrou[`node_modules/${a.path}`].version}`, external: true };
  });
} };
const out = new URL("../../supabase/functions/api/api.js", import.meta.url).pathname;
await build({ entryPoints: [new URL("../src/api/supabase.ts", import.meta.url).pathname], bundle: true, format: "esm", target: "es2022", charset: "utf8", minifyWhitespace: true, minifySyntax: true, outfile: out, plugins: [npm],
  banner: { js: "// Fichier généré par server/scripts/construire-api.mjs : ne pas modifier à la main." } });
console.log(`api.js : ${Math.round(readFileSync(out).length / 1024)} Ko`);
