// Compile l'agent interne et l'intègre dans app/index.html, entre les repères AGENT.
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
const page = new URL("../../app/index.html", import.meta.url);
const r = await build({ entryPoints: [new URL("../src/agent/index.ts", import.meta.url).pathname], bundle: true, write: false, format: "iife",
  globalName: "CVlinkAgent", target: "es2020", minify: true, charset: "utf8" });
const js = r.outputFiles[0].text.replace(/<\/script/gi, "<\\/script").trim();
const html = readFileSync(page, "utf8");
const re = /<!-- AGENT:debut -->[\s\S]*?<!-- AGENT:fin -->/;
if (!re.test(html)) throw new Error("Repères AGENT absents de app/index.html");
writeFileSync(page, html.replace(re, () => `<!-- AGENT:debut -->\n<script>${js}</script>\n<!-- AGENT:fin -->`));
console.log(`Agent intégré : ${Math.round(js.length / 1024)} Ko`);
