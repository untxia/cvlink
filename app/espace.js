/** Espace société : comptes, import, relecture, recherche, boîte mail. Les règles de sécurité sont dans la base, pas ici. */
import { lireScan } from "./ocr.js";

const BASE = "https://ilnyyhclmvxksqlnzxvr.supabase.co";
// Clé publique, faite pour être visible : seule, elle ne donne accès à aucune donnée.
const CLE = "sb_publishable_EARxRsLmLbFrcYr2ydkPxw_d7SPwo9J";
// Réglage commun à toutes les pages (config.js). Le vrai verrou est dans la base : prive.ouverture.
const OUVERT = window.CVLINK_CONFIG?.comptesActifs === true;
const sb = OUVERT ? window.supabase.createClient(BASE, CLE) : null;
const $ = (id) => document.getElementById(id);
const PAGE = 30;
let societe = null, societes = [], mode = "connexion", decalage = 0, importEnCours = false, recherche = 0;

/** Crée un élément. Le texte est toujours posé comme texte, jamais comme du HTML. */
function el(nom, props = {}, ...enfants) {
  const e = document.createElement(nom);
  for (const [k, v] of Object.entries(props)) k in e ? (e[k] = v) : e.setAttribute(k, v);
  e.append(...enfants.flat().filter((x) => x !== null && x !== undefined && x !== ""));
  return e;
}
function dire(texte, erreur = false) {
  const m = $("message");
  m.className = "status" + (erreur ? " err" : "");
  m.textContent = texte;
  if (texte) m.scrollIntoView({ block: "nearest" });
}
const ERREURS = [
  [/invalid login credentials/i, "E-mail ou mot de passe incorrect."], [/email not confirmed/i, "Confirmez d'abord votre adresse avec le lien reçu par e-mail."],
  [/already registered/i, "Un compte existe déjà avec cet e-mail."], [/rate limit|too many|security purposes/i, "Trop d'essais. Attendez quelques minutes."],
  [/password/i, "Mot de passe trop simple : 10 caractères au moins."], [/failed to fetch|network/i, "Pas de connexion. Vérifiez Internet et réessayez."],
];
const enClair = (e) => ERREURS.find(([r]) => r.test(e?.message ?? ""))?.[1] ?? (/[éèà]|^[A-Z][^.]+\.$/.test(e?.message ?? "") ? e.message : "Un problème est survenu. Réessayez dans un instant.");
async function ok(promesse) { const { data, error } = await promesse; if (error) throw error; return data; }
/** Lance une action de bouton : bloque le double clic et affiche l'erreur. */
async function agir(bouton, f) {
  if (bouton) bouton.disabled = true;
  dire("");
  try { return await f(); } catch (e) { dire(enClair(e), true); } finally { if (bouton) bouton.disabled = false; }
}
async function api(action, corps) {
  const { data } = await sb.auth.getSession();
  if (!data.session) throw new Error("Votre session a expiré. Reconnectez-vous.");
  const form = corps instanceof FormData;
  const r = await fetch(`${BASE}/functions/v1/api/${action}`, { method: "POST", headers: { authorization: `Bearer ${data.session.access_token}`, ...(form ? {} : { "content-type": "application/json" }) }, body: form ? corps : JSON.stringify({ organisation: societe.id, ...corps }) });
  if (r.ok && action === "scan") return await r.blob();
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erreur ?? "Un problème est survenu. Réessayez dans un instant.");
  return j;
}

// ------------------------------------------------------------------ Comptes
function montrer(id) { for (const m of ["m-compte", "m-societe", "m-espace"]) $(m).hidden = m !== id; $("sortir").hidden = id === "m-compte"; }
const MODES = { connexion: ["Connexion", "Se connecter", "Créer un compte"], inscription: ["Créer un compte", "Créer le compte", "J'ai déjà un compte"], oubli: ["Mot de passe oublié", "Recevoir un lien", "Retour à la connexion"], nouveau: ["Nouveau mot de passe", "Enregistrer", "Retour à la connexion"] };
function choisirMode(m) {
  mode = m;
  [$("compte-titre").textContent, $("compte-ok").textContent, $("vers-inscription").textContent] = MODES[m];
  const mdp = $("f-compte").elements.mdp, email = $("f-compte").elements.email;
  $("l-mdp").hidden = mdp.disabled = m === "oubli";
  $("l-email").hidden = email.disabled = m === "nouveau";
  mdp.autocomplete = m === "connexion" ? "current-password" : "new-password";
  mdp.minLength = m === "connexion" ? 1 : 10;
  $("aide-mdp").hidden = m !== "inscription" && m !== "nouveau";
  $("vers-oubli").hidden = m !== "connexion";
}
$("vers-inscription").onclick = () => { dire(""); choisirMode(mode === "connexion" ? "inscription" : "connexion"); };
$("vers-oubli").onclick = () => { dire(""); choisirMode("oubli"); };
$("f-compte").onsubmit = (ev) => {
  ev.preventDefault();
  const { email, mdp } = ev.target.elements, retour = location.origin + location.pathname + location.search;
  agir($("compte-ok"), async () => {
    if (mode === "connexion") await ok(sb.auth.signInWithPassword({ email: email.value.trim(), password: mdp.value }));
    else if (mode === "inscription") {
      const d = await ok(sb.auth.signUp({ email: email.value.trim(), password: mdp.value, options: { emailRedirectTo: retour } }));
      if (!d.session) { choisirMode("connexion"); dire("Compte créé. Ouvrez le lien reçu par e-mail, puis connectez-vous."); }
    } else if (mode === "oubli") {
      await ok(sb.auth.resetPasswordForEmail(email.value.trim(), { redirectTo: retour }));
      choisirMode("connexion"); dire("Si un compte existe avec cet e-mail, un lien vient d'être envoyé.");
    } else { await ok(sb.auth.updateUser({ password: mdp.value })); choisirMode("connexion"); dire("Mot de passe changé."); await ouvrir(); }
    mdp.value = "";
  });
};
$("sortir").onclick = () => agir($("sortir"), async () => { await sb.auth.signOut(); location.reload(); });

async function ouvrir() {
  const invitation = new URLSearchParams(location.search).get("invitation");
  if (invitation) {
    await ok(sb.rpc("accepter_invitation", { p_invitation: invitation })).then(() => dire("Bienvenue dans l'espace de votre société."), (e) => dire(enClair(e), true));
    history.replaceState(null, "", location.pathname);
  }
  const { data: { user } } = await sb.auth.getUser();
  if (!user) { choisirMode("connexion"); return montrer("m-compte"); }
  societes = (await ok(sb.from("membres").select("role, organisations(id, nom)").eq("utilisateur_id", user.id))).map((m) => ({ ...m.organisations, role: m.role }));
  if (!societes.length) return montrer("m-societe");
  $("choix-societe").hidden = societes.length < 2;
  $("choix-societe").replaceChildren(...societes.map((s) => el("option", { value: s.id }, s.nom)));
  await entrer(societes[0]);
}
async function entrer(s) {
  societe = s;
  const ecrit = s.role !== "lecture";
  $("nom-societe").textContent = s.nom;
  montrer("m-espace");
  $("t-mail").hidden = s.role !== "administrateur";
  $("t-ajouter").hidden = $("t-chercher").hidden = !ecrit;
  $("resultats").replaceChildren();
  $("suivi").hidden = true; $("lignes").replaceChildren();
  onglet(ecrit ? "ajouter" : "fiches");
  await compter();
}
$("choix-societe").onchange = (e) => agir(null, () => entrer(societes.find((s) => s.id === e.target.value)));
$("f-societe").onsubmit = (ev) => { ev.preventDefault(); agir(ev.submitter, async () => { await ok(sb.rpc("creer_organisation", { p_nom: ev.target.elements.nom.value, p_pays: "FR", p_langue: "fr" })); await ouvrir(); }); };

// ------------------------------------------------------------------ Onglets
const ONGLETS = ["ajouter", "fiches", "chercher", "mail"];
function onglet(nom) {
  for (const o of ONGLETS) { const actif = o === nom; $("v-" + o).hidden = !actif; $("t-" + o).setAttribute("aria-selected", actif); $("t-" + o).tabIndex = actif ? 0 : -1; }
  if (nom === "fiches") agir(null, () => chargerFiches(true));
  if (nom === "mail") agir(null, afficherMail);
}
for (const o of ONGLETS) {
  $("t-" + o).onclick = () => { dire(""); onglet(o); };
  $("t-" + o).onkeydown = (e) => {
    const pas = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!pas) return;
    const vus = ONGLETS.filter((x) => !$("t-" + x).hidden), n = vus[(vus.indexOf(o) + pas + vus.length) % vus.length];
    onglet(n); $("t-" + n).focus();
  };
}

// ------------------------------------------------------------------ Import
$("accord").onchange = (e) => { $("b-fichiers").disabled = $("b-dossier").disabled = !e.target.checked; };
$("b-dossier").hidden = !("webkitdirectory" in HTMLInputElement.prototype) || matchMedia("(pointer: coarse)").matches;
for (const n of ["fichiers", "dossier"]) { $("b-" + n).onclick = () => $("i-" + n).click(); $("i-" + n).onchange = (e) => { importer([...e.target.files]); e.target.value = ""; }; }
const depot = $("depot");
depot.ondragover = (e) => { e.preventDefault(); depot.classList.add("survol"); };
depot.ondragleave = () => depot.classList.remove("survol");
depot.ondrop = (e) => { e.preventDefault(); depot.classList.remove("survol"); $("accord").checked ? importer([...e.dataTransfer.files]) : dire("Cochez d'abord la case sur la protection des données.", true); };
addEventListener("beforeunload", (e) => { if (importEnCours) e.preventDefault(); });

const LUS = /\.(pdf|docx|odt|html?|txt|md|jpe?g|png|eml)$/i;
const ETATS = { enregistre: ["Ajouté", "ok"], mis_a_jour: ["Fiche mise à jour", "ok"], doublon: ["Déjà présent", ""], refuse: ["Refusé", "err"], pas_un_cv: ["Pas un CV, non gardé", ""], ocr_requis: ["Scan à lire", "warn"] };

async function envoyer(fichier, texteOcr) {
  const f = new FormData();
  f.set("organisation", societe.id); f.set("fichier", fichier, fichier.name);
  if (texteOcr !== undefined) f.set("texte_ocr", texteOcr);
  return (await api("importer", f)).resultats;
}
async function importer(tous) {
  if (importEnCours) return dire("Un import est déjà en cours.", true);
  // Un dossier contient souvent des fichiers cachés ou sans rapport.
  const fichiers = tous.filter((f) => LUS.test(f.name) && !f.name.startsWith("."));
  const ignores = tous.length - fichiers.length;
  if (!fichiers.length) return dire("Aucun fichier lisible. Un ancien fichier .doc doit être enregistré en .docx ou en PDF.", true);
  dire(""); importEnCours = true;
  $("suivi").hidden = false; $("lignes").replaceChildren(); $("suivi-titre").textContent = "Import en cours";
  $("suivi").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  $("barre").max = fichiers.length; $("barre").value = 0;
  const total = { ajoutes: 0, doublons: 0, refuses: 0, relire: 0 };
  const bilan = () => { $("bilan").textContent = `${$("barre").value} sur ${fichiers.length}. ${total.ajoutes} ajouté(s), ${total.doublons} déjà présent(s), ${total.refuses} refusé(s).` + (ignores ? ` ${ignores} fichier(s) d'un autre type ignoré(s).` : ""); };
  bilan();
  const file = [...fichiers];
  const travailler = async () => {
    for (let f; (f = file.shift()); ) {
      const etat = el("span", { className: "pastille" }, "Lecture…"), detail = el("small");
      $("lignes").prepend(el("li", {}, el("span", { className: "nom" }, el("b", {}, f.name), detail), etat));
      const poser = ([t, c]) => { etat.textContent = t; etat.className = "pastille " + c; };
      try {
        if (f.size > 10 * 1024 * 1024) throw new Error("Fichier trop gros (10 Mo au plus).");
        let r = await envoyer(f);
        if (r.length === 1 && r[0].statut === "ocr_requis" && !/\.eml$/i.test(f.name)) { etat.textContent = "Lecture du scan…"; r = await envoyer(f, await lireScan(f)); }
        for (const x of r) { if (x.statut === "enregistre" || x.statut === "mis_a_jour") { total.ajoutes++; if (x.aRelire) total.relire++; } else if (x.statut === "doublon") total.doublons++; else if (x.statut === "refuse") total.refuses++; }
        poser(ETATS[r[0].statut] ?? ["Terminé", ""]);
        detail.textContent = r[0].message ?? (r.length > 1 ? `${r.length} CV dans ce mail` : r[0].aRelire ? "Lecture à vérifier" : "");
      } catch (e) {
        total.refuses++; poser(["Échec", "err"]); detail.textContent = enClair(e);
        if (/^Limite de |session a expiré/.test(e.message)) file.length = 0;
      }
      $("barre").value++; bilan();
    }
  };
  try { await Promise.all([travailler(), travailler()]); } finally { importEnCours = false; }
  $("suivi-titre").textContent = "Import terminé";
  await compter().catch(() => undefined);
  if (total.ajoutes) $("lignes").before(el("button", { className: "btn", type: "button", onclick: (e) => { e.target.remove(); onglet("fiches"); } }, "Voir les fiches à valider"));
}

// ------------------------------------------------------------------ Fiches
async function compter() {
  const { count, error } = await sb.from("profils").select("candidat_id", { count: "exact", head: true }).eq("organisation_id", societe.id).is("verifie_le", null);
  if (error) throw error;
  $("nb-relire").hidden = !count; $("nb-relire").textContent = count;
  return count;
}
async function chargerFiches(debut) {
  if (debut) { decalage = 0; $("fiches").replaceChildren(); }
  const ici = societe.id;
  let q = sb.from("profils").select("candidat_id, fiche, alerte, verifie_le, candidats!inner(prenom, subdivision, cree_le)").eq("organisation_id", ici);
  if ($("filtre").value === "relire") q = q.is("verifie_le", null);
  const [lignes, nb, scans] = await Promise.all([ok(q.order("modifie_le", { ascending: false }).order("candidat_id").range(decalage, decalage + PAGE)), compter(),
    ok(sb.from("imports").select("id").eq("organisation_id", ici).eq("statut", "ocr_requis").order("cree_le").limit(50))]);
  if (ici !== societe.id) return;
  const ecrit = societe.role !== "lecture";
  $("b-sures").hidden = !nb || !ecrit;
  $("b-suite").hidden = lignes.length <= PAGE;
  $("scans").hidden = !scans.length || !ecrit;
  $("scans-texte").textContent = `${scans.length} scan(s) ou photo(s) à lire. La lecture se fait sur votre appareil.`;
  $("b-scans").onclick = () => lireScans(scans);
  const vues = lignes.slice(0, PAGE); decalage += vues.length;
  if (debut && !vues.length) $("fiches").append(el("li", {}, el("span", { className: "aide" }, $("filtre").value === "relire" ? "Aucune fiche à valider." : "Aucun CV pour l'instant. Ajoutez-en depuis l'onglet Ajouter.")));
  $("fiches").append(...vues.map((l) => el("li", {},
    el("span", { className: "nom" }, el("b", {}, l.candidats.prenom), el("small", {}, [l.fiche.poste, l.fiche.annees_experience ? `${l.fiche.annees_experience} an(s)` : null, l.candidats.subdivision ? `dép. ${l.candidats.subdivision}` : null].filter(Boolean).join(" · ") || "À préciser")),
    el("span", { className: "pastille " + (l.verifie_le ? "ok" : "warn") }, l.verifie_le ? "Validée" : l.alerte ? "À relire" : "À valider"),
    el("button", { className: "btn ghost sm", type: "button", onclick: () => ouvrirFiche(l) }, "Ouvrir"))));
}
$("filtre").onchange = () => agir(null, () => chargerFiches(true));
$("b-suite").onclick = (e) => agir(e.currentTarget, () => chargerFiches(false));
$("b-sures").onclick = (e) => agir(e.currentTarget, async () => {
  const n = await ok(sb.rpc("valider_fiches_sures", { p_organisation: societe.id }));
  await chargerFiches(true);
  dire(n ? `${n} fiche(s) validée(s). Celles qui restent sont à relire une par une.` : "Les fiches restantes sont à relire une par une.");
});
async function lireScans(scans) {
  await agir($("b-scans"), async () => {
    let lus = 0, rates = 0;
    for (const [i, s] of scans.entries()) {
      $("scans-texte").textContent = `Lecture du scan ${i + 1} sur ${scans.length}…`;
      try { const b = await api("scan", { id: s.id }); const r = await api("scan-lu", { id: s.id, texte: await lireScan(b) }); r.resultats[0].statut === "refuse" ? rates++ : lus++; } catch { rates++; }
    }
    await chargerFiches(true);
    dire(`${lus} scan(s) lu(s).` + (rates ? ` ${rates} illisible(s).` : ""), !lus);
    if (rates) $("scans").append(el("button", { className: "btn danger sm", type: "button", onclick: (e) => { if (confirm("Effacer les scans qui n'ont pas pu être lus ?")) agir(e.target, async () => { await ok(sb.from("imports").delete().eq("organisation_id", societe.id).eq("statut", "ocr_requis")); await api("effacer-fichiers", {}); e.target.remove(); await chargerFiches(true); }); } }, "Effacer les scans illisibles"));
  });
}

const PRENOM = /^\p{L}[\p{L}'’-]{0,39}$/u;
function corpsFiche(f) {
  return [
    f.points_forts ? el("p", {}, f.points_forts) : null,
    f.competences?.length ? el("div", {}, el("h3", {}, "Compétences"), el("ul", {}, f.competences.map((c) => el("li", {}, c)))) : null,
    f.experiences?.length ? el("div", {}, el("h3", {}, "Expériences"), el("ul", {}, f.experiences.map(([d, p, m]) => el("li", {}, el("b", {}, `${d} : ${p}`), m ? ` ${m}` : "")))) : null,
  ];
}
function ouvrirFiche(l) {
  const f = l.fiche, d = $("fiche"), ecrit = societe.role !== "lecture";
  const prenom = el("input", { value: l.candidats.prenom, maxLength: 40 }), poste = el("input", { value: f.poste ?? "", maxLength: 80 });
  const fermer = el("button", { className: "btn ghost sm", type: "button", onclick: () => d.close() }, "Fermer");
  $("fiche-corps").replaceChildren(...[
    el("div", { className: "tete" }, el("h2", { id: "fiche-nom" }, l.candidats.prenom), fermer),
    l.alerte ? el("p", { className: "pastille warn" }, l.alerte) : null,
    ecrit ? el("div", { className: "deux" }, el("label", {}, "Prénom", prenom), el("label", {}, "Métier", poste)) : el("p", {}, f.poste),
    el("p", { className: "aide" }, `${f.annees_experience || 0} an(s) d'expérience. Disponibilité : ${f.dispo ?? "à confirmer"}.`),
    ...corpsFiche(f),
    ecrit ? el("div", { className: "touches" },
      el("button", { className: "btn go", type: "button", onclick: (e) => agir(e.target, async () => {
        const p = prenom.value.trim();
        if (!PRENOM.test(p)) { prenom.focus(); prenom.setCustomValidity("Un seul prénom, sans nom de famille."); prenom.reportValidity(); return; }
        const cle = { organisation_id: societe.id };
        if (p !== l.candidats.prenom) await ok(sb.from("candidats").update({ prenom: p }).match({ ...cle, id: l.candidat_id }));
        // Deux temps : la base annule la validation quand le contenu change, puis la personne signe.
        if (p !== f.prenom || poste.value.trim() !== f.poste) await ok(sb.from("profils").update({ fiche: { ...f, prenom: p, poste: poste.value.trim() || "À préciser" } }).match({ ...cle, candidat_id: l.candidat_id }));
        await ok(sb.from("profils").update({ verifie_le: new Date().toISOString() }).match({ ...cle, candidat_id: l.candidat_id }));
        d.close(); await chargerFiches(true); dire("Fiche validée.");
      }) }, l.verifie_le ? "Enregistrer" : "Valider la fiche"),
      el("button", { className: "btn danger", type: "button", onclick: (e) => { if (confirm("Effacer ce candidat, son CV et ses fichiers ? C'est définitif.")) agir(e.target, async () => { await ok(sb.from("candidats").delete().match({ organisation_id: societe.id, id: l.candidat_id })); d.close(); await api("effacer-fichiers", {}); await chargerFiches(true); dire("Candidat effacé."); }); } }, "Effacer le candidat")) : null,
  ].filter(Boolean));
  prenom.oninput = () => prenom.setCustomValidity("");
  d.showModal();
}

// ------------------------------------------------------------------ Recherche
const communes = new Map();
let attente;
$("zone").onchange = (e) => { $("l-lieu").hidden = !Number(e.target.value); $("l-dep").hidden = e.target.value !== "dep"; };
async function chercherCommunes(nom) {
  const r = await fetch(`https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(nom)}&boost=population&limit=8&fields=nom,centre,codeDepartement`);
  if (!r.ok) throw new Error("Failed to fetch");
  const l = (await r.json()).filter((c) => c.centre).map((c) => ({ libelle: `${c.nom} (${c.codeDepartement})`, lat: c.centre.coordinates[1], lon: c.centre.coordinates[0] }));
  for (const c of l) communes.set(c.libelle.toLowerCase(), c);
  return l;
}
$("lieu").oninput = (e) => { clearTimeout(attente); const v = e.target.value.trim(); if (v.length > 1 && !communes.has(v.toLowerCase())) attente = setTimeout(async () => { try { $("communes").replaceChildren(...(await chercherCommunes(v)).map((c) => el("option", { value: c.libelle }))); } catch { /* la recherche finale affichera l'erreur */ } }, 250); };
$("f-chercher").onsubmit = (ev) => {
  ev.preventDefault();
  const { texte, zone, lieu, deps } = ev.target.elements, moi = ++recherche;
  agir($("b-chercher"), async () => {
    const corps = { texte: texte.value.trim() };
    if (Number(zone.value)) {
      const v = lieu.value.trim();
      const c = v ? communes.get(v.toLowerCase()) ?? (await chercherCommunes(v.replace(/\s*\(.*$/, "")))[0] : null;
      if (!c) { lieu.focus(); throw new Error("Indiquez une ville française pour le lieu de la mission."); }
      lieu.value = c.libelle;
      Object.assign(corps, { lat: c.lat, lon: c.lon, rayon: Number(zone.value), lieu: c.libelle });
    } else if (zone.value === "dep") {
      const codes = deps.value.toUpperCase().match(/\b(?:\d{2,3}|2[AB])\b/g);
      if (!codes) throw new Error("Indiquez au moins un numéro de département, par exemple 64.");
      corps.zones = codes.map((c) => `FR-${c}`);
    }
    const r = await api("rechercher", corps);
    if (moi === recherche) afficherResultats(r);
  });
};
const STATUTS = { oui: ["Oui", "ok"], non: ["Non", "err"], a_confirmer: ["À confirmer", "warn"] };
function afficherResultats(r) {
  const vide = !r.propositions.length;
  $("resultats").replaceChildren(
    el("p", { className: "status" }, vide ? (r.examines ? `${r.examines} fiche(s) examinée(s). ${r.remarque ?? "Aucun profil ne convient."}` : "Aucune fiche validée dans cette zone. Élargissez la zone ou validez des fiches.") : `${r.propositions.length} profil(s) proposé(s) sur ${r.examines} fiche(s) examinée(s).`),
    ...r.propositions.map((p) => el("article", { className: "bloc" },
      el("div", { className: "tete" }, el("h3", {}, p.prenom), el("span", { className: "pastille " + (p.adequation === "Forte" ? "ok" : "") }, `Adéquation ${p.adequation.toLowerCase()}`)),
      el("p", {}, p.raison), p.km !== null ? el("p", { className: "aide" }, `À ${p.km} km environ de la mission`) : null,
      el("ul", { className: "crit" }, p.criteres.map((c) => el("li", {}, el("span", { className: "pastille " + STATUTS[c.statut][1] }, STATUTS[c.statut][0]), el("span", {}, el("b", {}, c.critere), el("small", {}, c.preuve))))),
      el("button", { className: "btn ghost sm", type: "button", onclick: (e) => agir(e.target, async () => ouvrirFiche(await ok(sb.from("profils").select("candidat_id, fiche, alerte, verifie_le, candidats!inner(prenom, subdivision)").match({ organisation_id: societe.id, candidat_id: p.id }).single()))) }, "Voir la fiche"))));
}

// ------------------------------------------------------------------ Boîte mail
async function afficherMail() {
  const [{ domaine }, r] = await Promise.all([api("reception", {}), ok(sb.from("receptions").select("*").eq("organisation_id", societe.id).maybeSingle())]);
  const regler = (active, nouveau = false) => (e) => agir(e.target, async () => { await ok(sb.rpc("regler_reception", { p_organisation: societe.id, p_active: active, p_nouveau_code: nouveau })); await afficherMail(); });
  const bloc = [el("h2", {}, "Relier votre boîte mail")];
  if (!domaine) bloc.push(el("p", {}, "La réception des mails n'est pas encore ouverte. En attendant, enregistrez vos mails de candidature (.eml) et déposez-les dans l'onglet Ajouter : CVlink en sort les CV."));
  else if (!r?.active) {
    const coche = el("input", { type: "checkbox" }), b = el("button", { className: "btn go", type: "button", disabled: true, onclick: regler(true) }, "Créer mon adresse");
    coche.onchange = () => { b.disabled = !coche.checked; };
    bloc.push(el("p", {}, "CVlink vous donne une adresse. Votre messagerie y transfère les candidatures, et les CV se rangent seuls dans vos fiches. CVlink n'a jamais accès à votre boîte."),
      el("label", { className: "case" }, coche, "Nous avons signé l'accord sur la protection des données, et nos candidats sont informés que leur CV est traité avec cet outil."), b);
  } else {
    const adresse = `cv-${r.code}@${domaine}`;
    bloc.push(el("p", { className: "pastille ok" }, r.dernier_mail_le ? `Active. Dernier mail reçu le ${new Date(r.dernier_mail_le).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })}.` : "Active. Aucun mail reçu pour l'instant."),
      el("p", { className: "adresse" }, adresse),
      el("button", { className: "btn", type: "button", onclick: (e) => agir(e.target, async () => { await navigator.clipboard.writeText(adresse); dire("Adresse copiée."); }) }, "Copier l'adresse"),
      el("h3", {}, "Dans votre messagerie"),
      el("ol", {}, el("li", {}, "Créez une règle sur la boîte des candidatures."), el("li", {}, "Condition : le mail a une pièce jointe."), el("li", {}, "Action : transférer à l'adresse ci-dessus.")),
      el("p", { className: "aide" }, "Gardez cette adresse pour vous : tout mail envoyé là arrive dans vos fiches. Les documents qui ne sont pas des CV ne sont pas gardés."),
      el("div", { className: "touches" }, el("button", { className: "btn ghost sm", type: "button", onclick: (e) => { if (confirm("L'ancienne adresse ne marchera plus. Continuer ?")) regler(true, true)(e); } }, "Changer d'adresse"), el("button", { className: "btn danger sm", type: "button", onclick: regler(false) }, "Arrêter la réception")));
  }
  $("mail").replaceChildren(...bloc);
}

if (!OUVERT) $("m-ferme").hidden = false;
else sb.auth.onAuthStateChange((evenement, session) => {
  // Hors de ce rappel, comme demandé par Supabase : un appel ici bloquerait la page.
  setTimeout(() => {
    if (evenement === "PASSWORD_RECOVERY") { choisirMode("nouveau"); montrer("m-compte"); }
    else if (evenement === "INITIAL_SESSION" || evenement === "SIGNED_IN") { if (mode !== "nouveau" && !societe) session ? agir(null, ouvrir) : (choisirMode("connexion"), montrer("m-compte")); }
    else if (evenement === "SIGNED_OUT" && societe) location.reload();
  }, 0);
});
