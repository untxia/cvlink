/**
 * CV FICTIFS en six langues étrangères, avec les bonnes réponses et des pièges de confidentialité.
 * Écrits par nous : un bon score ici ne garantit pas le même score sur de vrais CV.
 */
import type { Langue } from "../../src/agent/index.js";
export interface CvMonde { langue: Langue; texte: string; prenom: string; metier: string; annees: number; dispo: "immediate" | "date" | "inconnue"; permisB: boolean; secrets: string[] }

interface Modele {
  prenoms: string[]; noms: string[]; villes: string[]; metiers: [string, string][]; mois: string[];
  exp: string; form: string; comp: string; perso: string; maintenant: string; jusque: string; depuis: string; de: string;
  immediat: string; des: (j: string) => string; permis: string; mission: (soc: string, ville: string) => string; competences: string; ecole: string;
}
const M: Record<Exclude<Langue, "fr">, Modele> = {
  en: { prenoms: ["Olivia", "Callum", "Priya", "Jamal"], noms: ["Hargreave", "OKONKWO", "Pemberton"], villes: ["Leeds", "Bristol", "Cardiff"],
    metiers: [["Forklift Driver", "cariste"], ["Warehouse Operative", "magasinier"], ["Order Picker", "preparateur-commandes"], ["Welder", "soudeur"], ["Bricklayer", "macon"], ["Healthcare Assistant", "aide-soignant"], ["Kitchen Porter", "commis-cuisine"], ["HGV Driver", "chauffeur-pl"], ["Electrician", "electricien"], ["Cleaner", "agent-entretien"]],
    mois: ["January", "March", "Sept", "October"], exp: "Work Experience", form: "Education", comp: "Skills", perso: "Personal Details", maintenant: "Present", jusque: "to", depuis: "Since", de: "",
    immediat: "Available immediately", des: (j) => `Available from ${j}`, permis: "Full driving licence category B", mission: (s, v) => `Working for ${s} in ${v}, reporting to Mr Whitlock.`, competences: "Teamwork, time keeping", ecole: "Riverside College" },
  es: { prenoms: ["Lucía", "Íñigo", "Marisol", "Diego"], noms: ["Etxeandia", "QUINTANILLA", "Zubizarreta"], villes: ["Bilbao", "Sevilla", "Vigo"],
    metiers: [["Carretillero", "cariste"], ["Camarera", "serveur"], ["Mozo de almacén", "magasinier"], ["Soldadora", "soudeur"], ["Albañil", "macon"], ["Cocinero", "cuisinier"], ["Electricista", "electricien"], ["Fontanero", "plombier"], ["Peón de obra", "manoeuvre-btp"], ["Auxiliar de enfermería", "aide-soignant"]],
    mois: ["enero de", "marzo", "septiembre de", "oct."], exp: "Experiencia laboral", form: "Formación", comp: "Habilidades", perso: "Datos personales", maintenant: "actualidad", jusque: "a", depuis: "Desde", de: "de ",
    immediat: "Disponibilidad inmediata", des: (j) => `Disponible desde el ${j}`, permis: "Carnet de conducir B", mission: (s, v) => `Trabajo en ${s}, en ${v}, con el señor Urrutikoetxea.`, competences: "Trabajo en equipo, puntualidad", ecole: "Instituto Miramar" },
  pt: { prenoms: ["Beatriz", "Tiago", "Inês", "Rafael"], noms: ["Figueiredo", "VASCONCELOS", "Magalhães"], villes: ["Braga", "Recife", "Setúbal"],
    metiers: [["Pedreiro", "macon"], ["Empregada de mesa", "serveur"], ["Operador de empilhadeira", "cariste"], ["Cozinheira", "cuisinier"], ["Soldador", "soudeur"], ["Eletricista", "electricien"], ["Operador de caixa", "caissier"], ["Estoquista", "magasinier"], ["Canalizador", "plombier"], ["Motorista de pesados", "chauffeur-pl"]],
    mois: ["janeiro de", "março", "setembro de", "out."], exp: "Experiência profissional", form: "Formação", comp: "Competências", perso: "Dados pessoais", maintenant: "atualmente", jusque: "até", depuis: "Desde", de: "de ",
    immediat: "Disponibilidade imediata", des: (j) => `Disponível a partir de ${j}`, permis: "Carta de condução B", mission: (s, v) => `Trabalho na ${s}, em ${v}, com o senhor Albuquerque.`, competences: "Trabalho em equipa, pontualidade", ecole: "Escola Atlântica" },
  de: { prenoms: ["Jürgen", "Annika", "Emre", "Katharina"], noms: ["Hohenstein", "BRUNNHUBER", "Weißgerber"], villes: ["Leipzig", "Bremen", "Kassel"],
    metiers: [["Gabelstaplerfahrer", "cariste"], ["Lagerist", "magasinier"], ["Schweißer", "soudeur"], ["Köchin", "cuisinier"], ["Maurer", "macon"], ["Elektriker", "electricien"], ["Produktionsmitarbeiterin", "agent-production"], ["Kellner", "serveur"], ["LKW-Fahrer", "chauffeur-pl"], ["Pflegehelferin", "aide-soignant"]],
    mois: ["Januar", "März", "September", "Okt."], exp: "Berufserfahrung", form: "Ausbildung", comp: "Kenntnisse", perso: "Persönliche Daten", maintenant: "heute", jusque: "bis", depuis: "Seit", de: "von ",
    immediat: "Ab sofort verfügbar", des: (j) => `Verfügbar ab ${j}`, permis: "Führerschein Klasse B", mission: (s, v) => `Arbeit bei ${s} in ${v}, Leitung Herr Dombrowski.`, competences: "Teamarbeit, Pünktlichkeit", ecole: "Berufsschule Nord" },
  it: { prenoms: ["Giulia", "Matteo", "Chiara", "Lorenzo"], noms: ["Bevilacqua", "SANTACROCE", "Montanari"], villes: ["Bergamo", "Lecce", "Trieste"],
    metiers: [["Carrellista", "cariste"], ["Magazziniere", "magasinier"], ["Saldatore", "soudeur"], ["Muratore", "macon"], ["Cuoca", "cuisinier"], ["Cameriere", "serveur"], ["Elettricista", "electricien"], ["Idraulico", "plombier"], ["Commessa", "vendeur"], ["Camionista", "chauffeur-pl"]],
    mois: ["gennaio", "marzo", "settembre", "ott."], exp: "Esperienza lavorativa", form: "Istruzione e formazione", comp: "Competenze", perso: "Dati personali", maintenant: "oggi", jusque: "al", depuis: "Dal", de: "dal ",
    immediat: "Disponibile da subito", des: (j) => `Disponibile dal ${j}`, permis: "Patente B", mission: (s, v) => `Lavoro presso ${s} a ${v}, con il signor Pellegrini.`, competences: "Lavoro di squadra, puntualità", ecole: "Istituto Leonardo" },
  nl: { prenoms: ["Lotte", "Daan", "Femke", "Joris"], noms: ["Vandenbroucke", "HOOGENDOORN", "Kuipers"], villes: ["Gent", "Utrecht", "Breda"],
    metiers: [["Heftruckchauffeur", "cariste"], ["Magazijnmedewerker", "magasinier"], ["Orderpicker", "preparateur-commandes"], ["Lasser", "soudeur"], ["Metselaar", "macon"], ["Kok", "cuisinier"], ["Elektricien", "electricien"], ["Vrachtwagenchauffeur", "chauffeur-pl"], ["Zorgkundige", "aide-soignant"], ["Productiemedewerker", "agent-production"]],
    mois: ["januari", "maart", "september", "okt."], exp: "Werkervaring", form: "Opleiding", comp: "Vaardigheden", perso: "Persoonlijke gegevens", maintenant: "heden", jusque: "tot", depuis: "Sinds", de: "van ",
    immediat: "Per direct beschikbaar", des: (j) => `Beschikbaar vanaf ${j}`, permis: "Rijbewijs B", mission: (s, v) => `Werk bij ${s} in ${v}, onder leiding van meneer Dijkhuizen.`, competences: "Teamwerk, stiptheid", ecole: "Technische School Zuid" },
};
const SOC = ["Norbavia", "Tarvel Group", "Ostrelle", "Quintavel", "Vandrelis"], NUM = ["01", "03", "09", "10"];

export function genererCvsMonde(parLangue: number, graine = 2027): CvMonde[] {
  let a = graine;
  const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const un = <T>(l: readonly T[]): T => l[Math.floor(r() * l.length)]!;
  return (Object.keys(M) as (keyof typeof M)[]).flatMap((langue) => Array.from({ length: parLangue }, () => {
    const m = M[langue], prenom = un(m.prenoms), nom = un(m.noms), ville = un(m.villes), [titre, metier] = un(m.metiers), soc = un(SOC);
    const annees = 1 + Math.floor(r() * 9), k = Math.floor(r() * 4), fin = 2025, debut = fin - annees;
    const encours = r() < 0.35;
    const periode = encours ? un([`${m.mois[k]} ${2026 - annees} - ${m.maintenant}`, `${m.depuis} ${m.mois[k]} ${2026 - annees}`])
      : un([`${NUM[k]}/${debut} - ${NUM[k]}/${fin}`, `${debut} – ${fin}`, `${m.de}${m.mois[k]} ${debut} ${m.jusque} ${m.mois[k]} ${fin}`, `${m.mois[k]} ${debut} – ${m.mois[k]} ${fin}`]);
    const poste = un([`${periode}  ${titre} - ${soc}, ${ville}`, `${titre}, ${soc}\n${periode}`.split("\n").reverse().join("\n")]);
    const dispo = un(["immediate", "date", "inconnue"] as const), permisB = r() < 0.5, mail = "contact.perso@exemple.org", tel = "+44 7700 900 123";
    const texte = [`${prenom} ${nom}`, titre, "", m.perso, `${mail} | ${tel} | ${ville}`, "", m.exp, poste, m.mission(soc, ville), "", m.form, `2010 - 2012 ${m.ecole}`, "", m.comp, m.competences,
      permisB ? m.permis : "", dispo === "immediate" ? m.immediat : dispo === "date" ? m.des("25/01/2027") : ""].join("\n");
    return { langue, texte, prenom, metier, annees, dispo, permisB, secrets: [nom, ville, soc, mail, tel, m.ecole, "Whitlock", "Urrutikoetxea", "Albuquerque", "Dombrowski", "Pellegrini", "Dijkhuizen"] };
  }));
}
