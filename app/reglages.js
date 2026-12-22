/* Réglages de l'appareil, communs à toutes les pages. Chargé dans l'en-tête, avant l'affichage, pour éviter un éclair blanc la nuit.
   Rien n'est envoyé : tout reste dans ce navigateur. */
(function () {
  "use strict";
  var CLE = "cvlink-reglages-v1", R = document.documentElement;
  var COULEURS = [["lagon", "Lagon", "#3fe0cd", "#5a22f0", "#ffcf24"], ["soleil", "Soleil", "#ffcb2e", "#c9106e", "#1fd6c1"], ["corail", "Corail", "#ff9b80", "#4a1fd0", "#ffdd3c"], ["lavande", "Lavande", "#b9a5ff", "#4a14c4", "#2ee6b8"], ["menthe", "Menthe", "#d9f3ee", "#4f46e5", "#2dd4bf"]];
  var ORIGINE = { mode: "auto", couleur: "lagon", animations: "toutes", taille: "normale", contraste: false, lecture: false, lieu: null, distance: "20", nombre: 5, affichage: "un", societe: "", intro: "", introActive: true, apprendre: true };
  var CHOIX = { mode: ["auto", "jour", "nuit"], couleur: COULEURS.map(function (c) { return c[0]; }), animations: ["toutes", "reduites"], taille: ["normale", "grande", "tres-grande"], distance: ["10", "20", "30", "40", "50", "none"], nombre: [3, 5, 8], affichage: ["un", "comparer"] };
  /* On ne garde que des valeurs connues : un stockage abîmé ne casse pas la page. */
  function propre(o) {
    var r = {}; o = o && typeof o === "object" ? o : {};
    Object.keys(ORIGINE).forEach(function (k) {
      var v = o[k], d = ORIGINE[k];
      if (CHOIX[k]) r[k] = CHOIX[k].indexOf(v) !== -1 ? v : d;
      else if (k === "lieu") r[k] = v && typeof v.nom === "string" && Math.abs(v.lat) <= 90 && Math.abs(v.lon) <= 180 ? { nom: v.nom.slice(0, 90), lat: +v.lat, lon: +v.lon, cc: String(v.cc || "").slice(0, 2), dep: v.dep ? String(v.dep).slice(0, 3) : null } : d;
      else if (typeof d === "string") r[k] = typeof v === "string" ? v.slice(0, k === "intro" ? 1500 : 120) : d;
      else r[k] = typeof v === "boolean" ? v : d;
    });
    return r;
  }
  function lire() { try { return propre(JSON.parse(localStorage.getItem(CLE))); } catch (e) { return propre(null); } }
  var etat = lire(), nuitAppareil = matchMedia("(prefers-color-scheme: dark)"), calmeAppareil = matchMedia("(prefers-reduced-motion: reduce)"), contrasteAppareil = matchMedia("(prefers-contrast: more)");
  function nuit() { return etat.mode === "nuit" || (etat.mode === "auto" && nuitAppareil.matches); }
  function calme() { return etat.animations === "reduites" || calmeAppareil.matches; }
  function appliquer() {
    if (etat.mode === "auto") R.removeAttribute("data-mode"); else R.setAttribute("data-mode", etat.mode);
    R.setAttribute("data-couleur", etat.couleur); R.toggleAttribute("data-calme", calme());
    R.setAttribute("data-taille", etat.taille); R.toggleAttribute("data-contraste", etat.contraste || contrasteAppareil.matches); R.toggleAttribute("data-lecture", etat.lecture);
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = getComputedStyle(R).getPropertyValue("--bg").trim() || m.content;
    document.querySelectorAll("[data-jour-nuit]").forEach(function (b) { b.setAttribute("aria-label", nuit() ? "Passer en mode jour" : "Passer en mode nuit"); b.title = b.getAttribute("aria-label"); });
    window.dispatchEvent(new CustomEvent("cvlink-reglages"));
  }
  /* Le changement de couleur s'ouvre en cercle depuis le bouton touché. */
  function changer(nouveau, depuis) {
    var visuel = ["mode", "couleur"].some(function (k) { return k in nouveau; });
    var faire = function () { etat = propre(Object.assign({}, etat, nouveau)); try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch (e) {} appliquer(); };
    if (!visuel || !depuis || calme() || !document.startViewTransition) { faire(); return; }
    var b = depuis.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(faire).ready.then(function () {
      R.animate({ clipPath: ["circle(0 at " + x + "px " + y + "px)", "circle(" + r + "px at " + x + "px " + y + "px)"] }, { duration: 520, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" });
    }).catch(function () {});
  }
  window.CVLINK_REGLAGES = { lire: function () { return Object.assign({}, etat); }, changer: changer, nuit: nuit, calme: calme, COULEURS: COULEURS, origine: function () { return propre(null); } };
  nuitAppareil.addEventListener("change", appliquer); calmeAppareil.addEventListener("change", appliquer); contrasteAppareil.addEventListener("change", appliquer);
  window.addEventListener("storage", function (e) { if (e.key === CLE) { etat = lire(); appliquer(); } });
  document.addEventListener("click", function (e) { var b = e.target.closest("[data-jour-nuit]"); if (b) changer({ mode: nuit() ? "jour" : "nuit" }, b); });
  document.addEventListener("DOMContentLoaded", appliquer);
  appliquer();
})();
