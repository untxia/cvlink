// Fabrique app/couleurs.css : palettes de jour et de nuit, communes à toutes les pages.
// Refuse d'écrire le fichier si un texte n'est pas assez lisible (contraste 4,5:1, norme WCAG AA).
// Usage : node scripts/generer-couleurs.mjs
import { writeFileSync } from "node:fs";
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => "#" + c.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
const mel = (a, b, t) => hex(rgb(a).map((x, i) => x + (rgb(b)[i] - x) * t));
const lum = (h) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ctr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// bg : fond de page ; accent : touches principales ; go : action positive ; nuit : fond et cartes de nuit
export const PALETTES = {
  lagon:   { nom: "Lagon",   bg: "#3fe0cd", accent: "#5a22f0", go: "#ffcf24", goBas: "#e07b00", nuit: ["#071c33", "#10304f"], accentN: "#a48bff", goN: "#ffd23f" },
  soleil:  { nom: "Soleil",  bg: "#ffcb2e", accent: "#c9106e", go: "#1fd6c1", nuit: ["#2a0f2e", "#45204a"], accentN: "#ff7db8", goN: "#3fe8d2" },
  corail:  { nom: "Corail",  bg: "#ff9b80", accent: "#4a1fd0", go: "#ffdd3c", goBas: "#e07b00", nuit: ["#26122f", "#40234c"], accentN: "#b9a0ff", goN: "#ffdd55" },
  lavande: { nom: "Lavande", bg: "#b9a5ff", accent: "#4a14c4", go: "#2ee6b8", nuit: ["#170f3d", "#2a1f63"], accentN: "#b7a1ff", goN: "#3df0c4" },
  menthe:  { nom: "Menthe",  bg: "#d9f3ee", accent: "#4f46e5", go: "#2dd4bf", nuit: ["#14143a", "#23235a"], accentN: "#9a94ff", goN: "#2dd4bf" },
};
const N = "#0d0a24", B = "#ffffff";
function jour(p) {
  const ink = "#17123f";
  return { bg: p.bg, surface: B, "surface-2": mel(p.bg, B, 0.8), ink, muted: "#3f3b66", line: mel(p.bg, "#3f3b66", 0.18),
    accent: p.accent, "accent-bas": mel(p.accent, N, 0.45), "accent-ink": B, "accent-soft": mel(p.accent, B, 0.86), lien: mel(p.accent, N, 0.2),
    go: p.go, "go-bas": p.goBas ?? mel(p.go, N, 0.45), "go-ink": "#1b1433", "blanc-bas": mel(p.bg, "#3f3b66", 0.28), "carte-bas": mel(p.bg, "#17123f", 0.3),
    ok: "#04392c", "ok-soft": "#c6f7e4", warn: "#6b3a00", "warn-soft": "#ffe59a", demo: "#7d0a29", "demo-soft": "#ffdbe3", err: "#7d0a29", "err-soft": "#ffdbe3" };
}
function nuit(p) {
  const [bg, s] = p.nuit, ink = "#f6f3ff";
  return { bg, surface: s, "surface-2": mel(bg, s, 0.45), ink, muted: mel(ink, s, 0.24), line: mel(s, B, 0.22),
    accent: p.accentN, "accent-bas": mel(p.accentN, N, 0.55), "accent-ink": "#160f33", "accent-soft": mel(s, p.accentN, 0.22), lien: mel(p.accentN, B, 0.35),
    go: p.goN, "go-bas": p.goBas ?? mel(p.goN, N, 0.5), "go-ink": "#160f33", "blanc-bas": mel(bg, "#000000", 0.5), "carte-bas": mel(bg, "#000000", 0.5),
    ok: "#7df0cf", "ok-soft": "#0c463d", warn: "#ffd977", "warn-soft": "#4d3706", demo: "#ffa6b8", "demo-soft": "#5b1a2c", err: "#ffa6b8", "err-soft": "#5b1a2c" };
}
const PAIRES = [["ink", "bg"], ["muted", "bg"], ["ink", "surface"], ["muted", "surface"], ["ink", "surface-2"], ["muted", "surface-2"], ["muted", "accent-soft"], ["ink", "accent-soft"], ["lien", "surface"], ["lien", "surface-2"], ["lien", "bg"],
  ["accent-ink", "accent"], ["go-ink", "go"], ["ok", "ok-soft"], ["ok", "surface"], ["ok", "bg"], ["warn", "warn-soft"], ["demo", "surface"], ["demo", "bg"], ["err", "err-soft"]];
const fautes = [], regle = (v, mode) => Object.entries(v).map(([k, x]) => `--${k}: ${x}`).join("; ") + `; color-scheme: ${mode}`;
let css = "/* Palettes de CVlink, jour et nuit. Fichier généré : server/scripts/generer-couleurs.mjs. Contrastes vérifiés (WCAG AA). */\n";
for (const [id, p] of Object.entries(PALETTES)) {
  const j = jour(p), n = nuit(p), sel = `:root${id === "lagon" ? "" : `[data-couleur="${id}"]`}`;
  for (const [m, v] of [["jour", j], ["nuit", n]]) for (const [a, b] of PAIRES) if (ctr(v[a], v[b]) < 4.5) fautes.push(`${id} ${m} : ${a} sur ${b} = ${ctr(v[a], v[b]).toFixed(2)}`);
  css += `${sel} { ${regle(j, "light")}; }\n${sel}[data-mode="nuit"] { ${regle(n, "dark")}; }\n@media (prefers-color-scheme: dark) { ${sel}:not([data-mode]) { ${regle(n, "dark")}; } }\n`;
}
css += `/* Bouton jour / nuit et réglages, communs */
::view-transition-old(root), ::view-transition-new(root) { animation: none; mix-blend-mode: normal; }
.jn { flex: none; display: grid; place-items: center; width: 48px; height: 44px; border: 0; border-radius: 15px; background: var(--surface); color: var(--ink); box-shadow: 0 5px 0 var(--carte-bas); cursor: pointer; margin-bottom: 5px; transition: transform .28s cubic-bezier(.34, 1.56, .64, 1), box-shadow .28s; }
.jn:active { transform: translateY(4px); box-shadow: 0 1px 0 var(--carte-bas); }
.jn svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
.jn .lune { display: none; }
:root[data-mode="nuit"] .jn .lune { display: block; } :root[data-mode="nuit"] .jn .soleil { display: none; }
@media (prefers-color-scheme: dark) { :root:not([data-mode]) .jn .lune { display: block; } :root:not([data-mode]) .jn .soleil { display: none; } }
/* Accessibilité : taille, contraste renforcé, lecture facilitée, couleurs forcées de Windows */
html { font-size: 100%; } :root[data-taille="grande"] { font-size: 118%; } :root[data-taille="tres-grande"] { font-size: 137%; }
.evitement { position: fixed; z-index: 100; left: 12px; top: -80px; padding: 14px 20px; border-radius: 16px; background: var(--ink); color: var(--bg); font-weight: 800; } .evitement:focus { top: 12px; }
:root[data-contraste] { --ink: #000; --muted: #000; --lien: #1a0080; --surface-2: #fff; --line: #000; --accent-soft: #fff; --ok: #003d2b; --warn: #4a2600; --demo: #6b0020; --err: #6b0020; }
:root[data-contraste][data-mode="nuit"] { --bg: #000; --surface: #000; --surface-2: #000; --ink: #fff; --muted: #fff; --lien: #ffe95c; --line: #fff; --accent-soft: #000; --ok: #a8ffe4; --warn: #ffe08a; --demo: #ffc2cf; --err: #ffc2cf; }
@media (prefers-color-scheme: dark) { :root[data-contraste]:not([data-mode]) { --bg: #000; --surface: #000; --surface-2: #000; --ink: #fff; --muted: #fff; --lien: #ffe95c; --line: #fff; --accent-soft: #000; --ok: #a8ffe4; --warn: #ffe08a; --demo: #ffc2cf; --err: #ffc2cf; } }
:root[data-contraste] :is(.bloc, .carte, .nav, .fcarte, .row, dialog, .btn, .jn, .rq-place, .rayons button, .fait, .pill, .seg, .garder, .cmp td, .cmp-bulle, .ln-stats span, .chip, .sugg, .cmp-barre, .rq-sugg-list, .fiche, .onglets, .pastille) { outline: 2px solid var(--ink); outline-offset: -2px; }
:root[data-contraste] :focus-visible { outline: 4px solid var(--ink); outline-offset: 3px; }
:root[data-lecture] body, :root[data-lecture] :is(button, input, select, textarea) { font-family: Verdana, "DejaVu Sans", sans-serif; letter-spacing: .03em; word-spacing: .12em; } :root[data-lecture] :is(p, li, td, label, .aide) { line-height: 1.75; } :root[data-lecture] :is(h1, h2, h3, .nom) { letter-spacing: 0; line-height: 1.3; }
@media (forced-colors: active) { .btn, .jn, .bloc, .row, .fcarte, .nav, .rayons button, .garder, .seg label, .coche span, .carte { border: 2px solid ButtonText; } [aria-selected="true"], [aria-pressed="true"], input:checked + span { outline: 3px solid Highlight; outline-offset: -5px; } }
:root[data-calme] *, :root[data-calme] *::before, :root[data-calme] *::after { animation: none !important; transition: none !important; }
`;
if (fautes.length) { console.error(fautes.join("\n")); process.exit(1); }
writeFileSync(new URL("../../app/couleurs.css", import.meta.url), css);
console.log(`${Object.keys(PALETTES).length} palettes, ${PAIRES.length * 10} contrastes vérifiés`);
