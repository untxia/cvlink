/**
 * CV et demandes en d'autres langues, par règles (ni API, ni modèle de langage).
 * Principe : reconnaître la langue, puis réécrire en français UNIQUEMENT les repères utiles
 * (titres de section, mois, « à ce jour », métiers, permis, disponibilité). Le moteur français fait le reste.
 * Les phrases libres ne sont pas traduites : elles sont donc retirées de la fiche (voir preparation.ts).
 */
import { METIERS } from "./referentiel.js";
import { norm } from "./texte.js";

export type Langue = "fr" | "en" | "es" | "pt" | "de" | "it" | "nl";
export const LANGUES: Record<Langue, string> = { fr: "français", en: "anglais", es: "espagnol", pt: "portugais", de: "allemand", it: "italien", nl: "néerlandais" };
type Etrangere = Exclude<Langue, "fr">;
const ORDRE: readonly Etrangere[] = ["en", "es", "pt", "de", "it", "nl"];

/** métier | anglais | espagnol | portugais | allemand | italien | néerlandais. « a/x » : masculin et féminin. */
const TABLE = `
cariste|forklift driver;forklift operator;fork lift driver;lift truck operator;reach truck driver|carretillero/a;operador de carretilla;conductor de carretilla;operario de carretilla;montacarguista|operador de empilhadeira;operador de empilhador;empilhadorista|gabelstaplerfahrer/in;staplerfahrer/in|carrellista;mulettista|heftruckchauffeur;heftruckbestuurder;reachtruckchauffeur
preparateur-commandes|order picker;warehouse picker;picker packer;picker and packer;order selector|preparador de pedidos;preparadora de pedidos;picker|separador de pedidos;separadora de pedidos;separador de mercadorias;preparador de encomendas|kommissionierer/in|addetto al picking;addetta al picking;addetto picking;preparatore di ordini|orderpicker;orderverzamelaar
magasinier|warehouse worker;warehouse operative;warehouse assistant;warehouse associate;storekeeper;stock clerk;warehouse operator|mozo de almacen;moza de almacen;almacenero/a;operario de almacen;operaria de almacen;almacenista|almoxarife;estoquista;auxiliar de armazem;operador de armazem;fiel de armazem|lagerist/in;lagerarbeiter/in;lagermitarbeiter/in;fachkraft fur lagerlogistik;lagerhelfer/in|magazziniere;magazziniera;addetto al magazzino;addetta al magazzino|magazijnmedewerker;magazijnier;logistiek medewerker
manutentionnaire|material handler;freight handler;warehouse loader;loader unloader;package handler|mozo de carga;cargador;cargadora;estibador/a|carregador/a;ajudante de carga;estivador/a|verlader/in;packer und verlader|facchino;addetto alla movimentazione merci;scaricatore|lader losser;sjouwer
agent-production|production operative;production worker;production operator;factory worker;manufacturing operator|operario de produccion;operaria de produccion;operario de fabrica;operaria de fabrica;peon industrial;peon de fabrica|operador de producao;operadora de producao;auxiliar de producao;operario fabril;operaria fabril|produktionsmitarbeiter/in;produktionshelfer/in;fabrikarbeiter/in|operaio di produzione;operaia di produzione;addetto alla produzione;addetta alla produzione;operaio generico|productiemedewerker;fabrieksarbeider
operateur-ligne|machine operator;production line operator;line operator|operador de maquina;operadora de maquina;maquinista de linea;operador de linea;operadora de linea|operador de maquinas;operadora de maquinas;operador de linha|maschinenbediener/in;anlagenfuhrer/in;maschinenfuhrer/in;anlagenbediener/in|operatore di macchina;operatore di linea;conduttore di macchine;conduttore di linea|machineoperator;procesoperator;lijnoperator
regleur|machine setter;cnc machinist;cnc operator;machinist;tool setter;cnc setter|ajustador;tornero/a;fresador/a;operador cnc|torneiro mecanico;fresador/a;operador cnc|zerspanungsmechaniker/in;maschineneinrichter/in;cnc fraser/in;cnc dreher/in|tornitore;fresatore;operatore cnc;attrezzista|cnc operator;verspaner;machinesteller
agent-conditionnement|packer;packaging operative;packaging operator;packing operative|envasador/a;empaquetador/a;operario de envasado;operaria de envasado|embalador/a;auxiliar de embalagem|verpacker/in;verpackungsmitarbeiter/in|confezionatore;confezionatrice;addetto al confezionamento;addetta al confezionamento;imballatore|inpakker;inpakster;verpakkingsmedewerker
operateur-agroalimentaire|food production operative;food processing worker;food process operative|operario de industria alimentaria;operaria de industria alimentaria;manipulador de alimentos;manipuladora de alimentos|operador de industria alimentar;operadora de industria alimentar;manipulador de alimentos|lebensmitteltechniker/in;mitarbeiter lebensmittelproduktion|operaio alimentare;addetto alla produzione alimentare|voedingsoperator;medewerker voedingsindustrie
desosseur|boner;meat cutter;deboner|deshuesador/a;despiecero/a|desossador/a|zerleger/in;fleischzerleger/in|disossatore;disossatrice|uitbener;uitbeenster
soudeur|welder;mig welder;tig welder;welder fabricator|soldador/a|soldador/a|schweisser/in|saldatore;saldatrice|lasser
chaudronnier|boilermaker;sheet metal worker|calderero/a;chapista industrial|caldeireiro/a|kesselschmied;blechbauer;konstruktionsmechaniker/in|calderaio;carpentiere in ferro;lattoniere industriale|ketelmaker;plaatwerker
tuyauteur|pipefitter;pipe fitter|tubero/a;tubista|encanador industrial;tubista|rohrleitungsbauer/in|tubista|pijpfitter
metallier|steel erector;metalworker;metal fabricator;locksmith|cerrajero/a;montador de estructuras metalicas|serralheiro/a|metallbauer/in;schlosser/in;stahlbaumonteur/in|fabbro;montatore di strutture metalliche|metaalbewerker;constructiebankwerker;slotenmaker
technicien-maintenance|maintenance technician;maintenance engineer;maintenance mechanic;maintenance operative|tecnico de mantenimiento;tecnica de mantenimiento;mecanico de mantenimiento;operario de mantenimiento|tecnico de manutencao;tecnica de manutencao;mecanico de manutencao|instandhaltungstechniker/in;wartungstechniker/in;instandhalter/in;betriebsschlosser/in|manutentore;tecnico manutentore;tecnico di manutenzione|onderhoudsmonteur;onderhoudstechnicus
electromecanicien|electromechanical technician;electromechanic|electromecanico/a|eletromecanico/a|elektromechaniker/in;mechatroniker/in|elettromeccanico;elettromeccanica|elektromecanicien;elektromonteur
electricien|electrician|electricista|eletricista|elektriker/in;elektroniker/in;elektroinstallateur/in|elettricista|elektricien
mecanicien|mechanic;car mechanic;auto mechanic;vehicle technician;automotive technician;diesel mechanic|mecanico/a;mecanico de automoviles;mecanica de automoviles|mecanico/a;mecanico de automoveis|kfz mechaniker/in;kfz mechatroniker/in;automechaniker/in|meccanico;meccanica d'auto;autoriparatore|automonteur;monteur;mecanicien
preparateur-vehicules|car valeter;vehicle valeter;car detailer;car washer|lavacoches;preparador de vehiculos;preparadora de vehiculos|lavador de carros;lavador de veiculos|fahrzeugaufbereiter/in;fahrzeugpfleger/in|addetto al lavaggio auto;lavamacchine|autopoetser;poetser auto's
macon|bricklayer;stonemason;mason|albanil|pedreiro/a|maurer/in|muratore;muratrice|metselaar
coffreur|formwork carpenter;shuttering carpenter;steel fixer;rebar worker|encofrador/a;ferrallista|carpinteiro de cofragem;armador de ferro|schalungsbauer/in;eisenflechter/in;betonbauer/in|carpentiere edile;ferraiolo|bekister;ijzervlechter;betonbewerker
manoeuvre-btp|construction labourer;construction laborer;general labourer;general laborer;construction worker;building labourer|peon de obra;peon de construccion;peon de albanil;operario de construccion|servente de pedreiro;ajudante de pedreiro;servente de obras;servente|bauhelfer/in;bauarbeiter/in|manovale;manovale edile;operaio edile|bouwvakker;grondwerker;bouwhulp
plaquiste|drywall installer;dryliner;dry liner;plasterer;drywaller|pladurista;montador de pladur;yesero/a;escayolista|gesseiro/a;aplicador de pladur|trockenbauer/in;trockenbaumonteur/in;stuckateur/in;gipser/in|cartongessista;intonacatore|stukadoor;gipsplaatmonteur
peintre|painter and decorator;house painter;painter;industrial painter|pintor/a|pintor/a|maler/in;maler und lackierer;malerin und lackiererin|imbianchino;imbianchina;pittore edile|schilder;huisschilder
plombier|plumber|fontanero/a;plomero/a;gasfiter|canalizador/a;encanador/a|klempner/in;installateur/in;anlagenmechaniker/in;sanitarinstallateur/in|idraulico;idraulica|loodgieter
chauffagiste|heating engineer;hvac technician;hvac installer;gas engineer|calefactor;instalador de calefaccion;tecnico de climatizacion|tecnico de aquecimento;tecnico de avac;tecnico de climatizacao|heizungsbauer/in;heizungsinstallateur/in|termoidraulico;caldaista|verwarmingsmonteur;verwarmingsinstallateur;cv monteur
frigoriste|refrigeration technician;refrigeration engineer;refrigeration mechanic|frigorista;tecnico frigorista|tecnico de refrigeracao;tecnico de frio|kaltetechniker/in;kalteanlagenbauer/in|frigorista|koeltechnicus;koelmonteur
menuisier|joiner;cabinet maker;carpenter joiner;cabinetmaker|carpintero/a;ebanista|marceneiro/a|tischler/in;schreiner/in|falegname;serramentista|schrijnwerker;meubelmaker
charpentier|carpenter;roof carpenter;framer|carpintero de armar;carpintero de obra|carpinteiro/a|zimmermann;zimmerer/in|carpentiere in legno;carpentiere|timmerman;dakwerker timmerman
couvreur|roofer|techador/a;tejador/a|telhador/a|dachdecker/in|conciatetti;copritetto|dakdekker;dakwerker
zingueur|tinsmith;roof plumber|zinguero/a;hojalatero/a|funileiro/a|spengler/in;bauklempner/in;flaschner|lattoniere;lattoniera|zinkwerker
conducteur-engins|excavator operator;plant operator;heavy equipment operator;digger driver;crane operator;bulldozer operator|maquinista de excavadora;operador de maquinaria pesada;palista;gruista;operador de excavadora|operador de escavadora;operador de maquinas pesadas;operador de retroescavadeira;gruista|baggerfahrer/in;kranfuhrer/in;baumaschinenfuhrer/in|escavatorista;gruista;operatore macchine movimento terra|graafmachinist;kraanmachinist;machinist grondverzet
chauffeur-pl|hgv driver;lgv driver;truck driver;lorry driver;hgv class 1 driver;long haul driver|camionero/a;conductor de camion;conductora de camion;chofer de camion;conductor de trailer|motorista de caminhao;motorista de pesados;camionista;caminhoneiro/a|lkw fahrer/in;berufskraftfahrer/in;kraftfahrer/in|camionista;autista di camion;autotrasportatore;autista ce|vrachtwagenchauffeur;chauffeur ce
chauffeur-livreur|delivery driver;van driver;courier;courier driver|repartidor/a;conductor repartidor;conductora repartidora;mensajero/a|entregador/a;motorista de entregas;motorista entregador;estafeta|auslieferungsfahrer/in;lieferfahrer/in;kurierfahrer/in;paketzusteller/in|corriere;autista consegne;fattorino|koerier;bezorger;pakketbezorger
facteur|postman;postwoman;mail carrier;letter carrier;postal worker|cartero/a|carteiro/a|brieftrager/in;briefzusteller/in;postbote;postbotin|portalettere;postino;postina|postbode;postbezorger
agent-entretien|cleaner;janitor;office cleaner;cleaning operative;custodian;housekeeper|limpiador/a;personal de limpieza;operario de limpieza;operaria de limpieza;camarera de pisos|auxiliar de limpeza;empregada de limpeza;faxineiro/a;agente de limpeza|reinigungskraft;raumpfleger/in;gebaudereiniger/in;putzkraft|addetto alle pulizie;addetta alle pulizie;operatore delle pulizie|schoonmaker;schoonmaakster;poetshulp;interieurverzorgster
ash|hospital cleaner;hospital housekeeper;ward housekeeper;hospital porter|celador/a;limpiador hospitalario;limpiadora hospitalaria|assistente operacional hospitalar;auxiliar de limpeza hospitalar|stationshilfe;krankenhausreinigungskraft|ausiliario sanitario;ausiliaria sanitaria|ziekenhuisschoonmaker;logistiek medewerker zorg
aide-soignant|nursing assistant;healthcare assistant;nurse aide;certified nursing assistant;nursing aide;health care assistant|auxiliar de enfermeria;tcae|auxiliar de enfermagem;auxiliar de acao medica|pflegehelfer/in;pflegeassistent/in;krankenpflegehelfer/in;altenpflegehelfer/in|operatore socio sanitario;operatrice socio sanitaria;oss|zorgkundige;verpleeghulp;verzorgende
auxiliaire-vie|care assistant;care worker;support worker;caregiver;carer|gerocultor/a;auxiliar de geriatria;cuidador/a;asistente personal|cuidador/a;cuidador de idosos;cuidadora de idosos;agente de geriatria|betreuungskraft;alltagsbegleiter/in;seniorenbetreuer/in|badante;assistente familiare;assistente agli anziani|begeleider zorg;woonbegeleider;mantelzorger
aide-domicile|home care assistant;home care worker;home help;domiciliary care worker;home health aide|auxiliar de ayuda a domicilio;ayuda a domicilio;empleada de hogar;empleado de hogar|ajudante familiar;empregada domestica;apoio domiciliario|haushaltshilfe;hauswirtschafter/in|assistente domiciliare;collaboratrice domestica;collaboratore domestico;colf|thuishulp;huishoudelijke hulp;gezinshelpster
cuisinier|cook;chef;chef de partie;sous chef;line cook;head chef|cocinero/a;jefe de cocina;jefa de cocina;jefe de partida|cozinheiro/a;chefe de cozinha|koch;kochin;beikoch;kuchenchef/in|cuoco;cuoca;capo cuoco|kok;kokkin;chef kok
commis-cuisine|kitchen assistant;kitchen porter;commis chef;kitchen helper;prep cook|ayudante de cocina;auxiliar de cocina;pinche de cocina;pinche|ajudante de cozinha;auxiliar de cozinha|kuchenhilfe;kuchenhelfer/in|aiuto cuoco;aiuto cuoca;commis di cucina|keukenhulp;hulpkok;keukenmedewerker
plongeur|dishwasher;pot washer|lavaplatos;friegaplatos|lavador de louca;copeiro/a|spuler;spulkraft;tellerwascher/in|lavapiatti|afwasser;afwashulp
serveur|waiter;waitress;food server;waiting staff;restaurant server|camarero/a;mesero/a;mozo de restaurante|empregado de mesa;empregada de mesa;garcom;garconete|kellner/in;servicekraft;servicemitarbeiter/in|cameriere;cameriera;cameriere di sala|ober;serveerster;kelner;bediening
barman|bartender;barman;barmaid;barista;bar staff|barman;barista;camarero de barra;camarera de barra|barman;bartender;barista;empregado de bar|barkeeper;barmann;barista|barista;barman;barman;banconista bar|barman;barista;barkeeper;barmedewerker
boucher|butcher|carnicero/a;charcutero/a|acougueiro/a;talhante|metzger/in;fleischer/in;fleischereiverkaufer/in|macellaio;macellaia|slager;beenhouwer
vendeur|sales assistant;shop assistant;retail assistant;sales associate;retail sales associate;salesperson|dependiente;dependienta;vendedor/a|vendedor/a;operador de loja;operadora de loja;atendente de loja|verkaufer/in;einzelhandelskaufmann;einzelhandelskauffrau;verkaufsberater/in|commesso;commessa;addetto alle vendite;addetta alle vendite|verkoper;verkoopster;winkelmedewerker;verkoopmedewerker
caissier|cashier;checkout operator;till operator|cajero/a|caixa de supermercado;operador de caixa;operadora de caixa|kassierer/in;kassenkraft|cassiere;cassiera|kassier;kassierster;kassamedewerker;caissiere
employe-libre-service|shelf stacker;shelf filler;stocker;grocery clerk;replenishment assistant|reponedor/a|repositor/a|regalauffuller/in;warenverraumer/in;regaleinraumer|scaffalista;addetto al rifornimento|vakkenvuller;rekkenvuller;aanvuller
assistant-administratif|administrative assistant;office assistant;office administrator;admin assistant;office clerk;administrative clerk|auxiliar administrativo;auxiliar administrativa;administrativo;administrativa|assistente administrativo;assistente administrativa;auxiliar administrativo|verwaltungsangestellte;verwaltungsangestellter;burokaufmann;burokauffrau;kaufmann fur buromanagement;kauffrau fur buromanagement;sachbearbeiter/in|impiegato amministrativo;impiegata amministrativa;assistente amministrativo;assistente amministrativa|administratief medewerker;administratief bediende;administratief assistent
secretaire|secretary;legal secretary;medical secretary|secretario/a|secretario/a|sekretar/in|segretario;segretaria|secretaresse;secretaris
agent-accueil|receptionist;front desk agent;front desk clerk;switchboard operator|recepcionista|rececionista;recepcionista|empfangsmitarbeiter/in;rezeptionist/in;empfangskraft|receptionist;addetto alla reception;addetta alla reception;centralinista|receptionist;receptioniste;baliemedewerker
comptable|accountant;bookkeeper;accounts assistant;accounting clerk;payroll clerk|contable;auxiliar contable|contabilista;contador/a;auxiliar de contabilidade|buchhalter/in;finanzbuchhalter/in|contabile;ragioniere;ragioniera|boekhouder;boekhoudster
jardinier|gardener;landscaper;groundskeeper;landscape gardener;groundsman|jardinero/a;paisajista|jardineiro/a;paisagista|gartner/in;landschaftsgartner/in|giardiniere;giardiniera|tuinman;hovenier;tuinier
ouvrier-agricole|farm worker;farm labourer;farm laborer;agricultural worker;fruit picker;farmhand|peon agricola;jornalero/a;trabajador agricola;trabajadora agricola;temporero/a|trabalhador agricola;trabalhadora agricola;trabalhador rural;apanhador de fruta|erntehelfer/in;landarbeiter/in;landwirtschaftlicher helfer|bracciante agricolo;bracciante agricola;operaio agricolo;operaia agricola|landarbeider;seizoenarbeider;plukker
`;

/** Appellations par langue : terme normalisé → libellé français du métier. */
const TERMES: Record<Etrangere, Map<string, string>> = { en: new Map(), es: new Map(), pt: new Map(), de: new Map(), it: new Map(), nl: new Map() };
/** Le terme français écrit à la place : la première appellation du référentiel, donc toujours reconnue. */
const libelles = new Map(METIERS.map((m) => [m.id, m.termes[0]!]));
for (const ligne of TABLE.trim().split("\n")) {
  const [id = "", ...cols] = ligne.split("|");
  cols.forEach((col, i) => {
    for (const t of col.split(";")) {
      const [base = "", suffixe] = t.split("/");
      const formes = suffixe === undefined ? [base] : [base, suffixe === "a" && base.endsWith("o") ? base.slice(0, -1) + "a" : base + suffixe];
      for (const f of formes) TERMES[ORDRE[i]!].set(norm(f), libelles.get(id)!);
    }
  });
}
export const nombreAppellations = (l: Etrangere) => TERMES[l].size;

const MOTS: Record<Langue, string> = {
  fr: "le les des du et une dans avec pour sur depuis experience experiences professionnelles formation competences permis nous recherchons cherche mission janvier fevrier juin juillet aout decembre a en ans",
  en: "the and with for from of to in experience work education skills present driving licence license available we are looking need years january february march june july august october december",
  es: "el los las y con para de en desde experiencia laboral formacion habilidades actualidad carnet conducir disponible buscamos necesitamos anos enero febrero marzo junio julio agosto octubre diciembre hasta",
  pt: "o os as e com para de em desde experiencia profissional formacao habilidades competencias atual atualmente presente carta conducao disponivel procuramos precisamos anos janeiro fevereiro marco junho julho agosto outubro dezembro ate",
  de: "der die das und mit fur von bis seit berufserfahrung ausbildung kenntnisse heute fuhrerschein verfugbar wir suchen jahre januar februar marz juni juli oktober dezember",
  it: "il gli e con per di da dal esperienza esperienze lavorative formazione istruzione competenze oggi attuale patente disponibile cerchiamo anni gennaio febbraio marzo giugno luglio agosto ottobre dicembre",
  nl: "de het een en met voor van tot sinds werkervaring opleiding vaardigheden heden rijbewijs beschikbaar wij zoeken jaar januari februari maart juni juli augustus oktober december",
};
const VOTES = Object.fromEntries(Object.entries(MOTS).map(([k, v]) => [k, new Set(v.split(" "))])) as Record<Langue, Set<string>>;

const prep = (s: string) => norm(s.replace(/ß/g, "ss"));
const echappe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Expressions régulières des métiers, de la plus longue à la plus courte, pluriel simple accepté. */
const RE_METIERS = Object.fromEntries(ORDRE.map((l) => {
  const pluriel = l === "de" ? "(?:nen|en|n)?" : l === "it" ? "" : "(?:s|es|en)?";
  const corps = [...TERMES[l].keys()].sort((a, b) => b.length - a.length).map((t) => echappe(t).replace(/ /g, "[\\s/-]+")).join("|");
  return [l, new RegExp(`(?<![a-z0-9])(${corps})${pluriel}(?![a-z0-9])`, "g")];
})) as Record<Etrangere, RegExp>;

/** Langue d'un texte. Dans le doute, français : le moteur français reste prudent. */
export function detecterLangue(texte: string): Langue {
  const t = prep(String(texte ?? "")).slice(0, 8000);
  const mots = t.split(/[^a-z0-9]+/);
  let mieux: Langue = "fr", max = 0;
  const francais = METIERS.some((m) => m.termes.some((x) => x.length > 5 && t.includes(x)));
  for (const l of Object.keys(MOTS) as Langue[]) {
    let score = mots.filter((w) => VOTES[l].has(w)).length;
    if (l === "fr") score += francais ? 1.5 : 0;
    else score += (t.match(RE_METIERS[l]) ?? []).length * 1.5;
    if (score > max) { max = score; mieux = l; }
  }
  return mieux;
}

const MOIS_FR = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];
const MOIS: Record<Etrangere, string> = {
  en: "january|jan february|feb march|mar april|apr may june|jun july|jul august|aug september|sept|sep october|oct november|nov december|dec",
  es: "enero|ene febrero|feb marzo|mar abril|abr mayo|may junio|jun julio|jul agosto|ago septiembre|setiembre|sept|sep octubre|oct noviembre|nov diciembre|dic",
  pt: "janeiro|jan fevereiro|fev marco|mar abril|abr maio|mai junho|jun julho|jul agosto|ago setembro|set outubro|out novembro|nov dezembro|dez",
  de: "januar|janner|jan februar|feb marz|maerz|mar april|apr mai juni|jun juli|jul august|aug september|sept|sep oktober|okt november|nov dezember|dez",
  it: "gennaio|gen febbraio|feb marzo|mar aprile|apr maggio|mag giugno|giu luglio|lug agosto|ago settembre|sett|set ottobre|ott novembre|nov dicembre|dic",
  nl: "januari|jan februari|feb maart|mrt april|apr mei juni|jun juli|jul augustus|aug september|sept|sep oktober|okt november|nov december|dec",
};
const TITRES: Record<Etrangere, [string, string][]> = {
  en: [["Expériences professionnelles", "work experience|professional experience|employment history|work history|experience|employment|career history"], ["Formation", "education|education and training|qualifications|training|academic background"], ["Compétences", "skills|key skills|technical skills|core skills|competencies"], ["Langues", "languages"], ["Loisirs", "interests|hobbies|hobbies and interests"], ["Permis", "licences|licenses|certifications|certificates|licences and certifications|licenses and certifications"], ["Profil", "profile|summary|personal details|personal information|contact|contact details|about me|objective|professional summary|personal statement|references"]],
  es: [["Expériences professionnelles", "experiencia laboral|experiencia profesional|experiencia|trayectoria profesional"], ["Formation", "formacion|formacion academica|educacion|estudios"], ["Compétences", "habilidades|competencias|aptitudes|conocimientos"], ["Langues", "idiomas"], ["Loisirs", "intereses|aficiones"], ["Permis", "permisos|certificados|carnets|permisos y certificados|certificaciones"], ["Profil", "perfil|perfil profesional|datos personales|contacto|sobre mi|objetivo|resumen|referencias"]],
  pt: [["Expériences professionnelles", "experiencia profissional|experiencia|experiencias profissionais|percurso profissional"], ["Formation", "formacao|formacao academica|educacao|escolaridade"], ["Compétences", "competencias|habilidades|aptidoes"], ["Langues", "idiomas|linguas"], ["Loisirs", "interesses"], ["Permis", "cartas|certificados|certificacoes|licencas"], ["Profil", "perfil|perfil profissional|dados pessoais|contacto|contato|sobre mim|objetivo|resumo|referencias"]],
  de: [["Expériences professionnelles", "berufserfahrung|berufspraxis|beruflicher werdegang|werdegang|praktische erfahrung"], ["Formation", "ausbildung|bildung|schulbildung|bildungsweg|aus- und weiterbildung|weiterbildung"], ["Compétences", "kenntnisse|fahigkeiten|kompetenzen|fachkenntnisse"], ["Langues", "sprachen|sprachkenntnisse"], ["Loisirs", "hobbys|interessen|hobbys und interessen"], ["Permis", "fuhrerscheine|zertifikate|scheine|fuhrerscheine und zertifikate"], ["Profil", "profil|personliche daten|kontakt|uber mich|ziel|personliche angaben|referenzen"]],
  it: [["Expériences professionnelles", "esperienza lavorativa|esperienze lavorative|esperienza professionale|esperienze professionali|esperienza"], ["Formation", "formazione|istruzione|istruzione e formazione|studi"], ["Compétences", "competenze|capacita|competenze tecniche|capacita e competenze"], ["Langues", "lingue"], ["Loisirs", "interessi|hobby"], ["Permis", "patenti|certificazioni|attestati|patenti e certificazioni"], ["Profil", "profilo|dati personali|informazioni personali|contatti|contatto|obiettivo|chi sono|referenze"]],
  nl: [["Expériences professionnelles", "werkervaring|beroepservaring|professionele ervaring|ervaring"], ["Formation", "opleiding|opleidingen|studies|onderwijs"], ["Compétences", "vaardigheden|competenties|kennis"], ["Langues", "talen|talenkennis"], ["Loisirs", "interesses|hobby's"], ["Permis", "rijbewijzen|certificaten|attesten"], ["Profil", "profiel|persoonlijke gegevens|persoonsgegevens|contact|over mij|doel|samenvatting|referenties"]],
};
const TITRE_DE = Object.fromEntries(ORDRE.map((l) => [l, new Map(TITRES[l].flatMap(([fr, x]) => x.split("|").map((t) => [t, fr] as const)))])) as Record<Etrangere, Map<string, string>>;

const MAINTENANT: Record<Etrangere, string> = {
  en: "present|current|currently|now|today|date|to date|ongoing", es: "actualidad|la actualidad|actual|actualmente|hoy|presente|la fecha", pt: "atualidade|a atualidade|atual|atualmente|hoje|presente|o presente|ao momento",
  de: "heute|jetzt|aktuell|dato|gegenwartig", it: "oggi|attuale|attualmente|in corso|presente", nl: "heden|nu|vandaag|huidig",
};
const JUSQUE: Record<Etrangere, string> = { en: "to|until|till|through|up to", es: "hasta|al?", pt: "ate|a|ao", de: "bis(?: zum)?|bis heute", it: "al?|fino al?|ad", nl: "tot(?: en met)?|t/m" };
const DEPUIS: Record<Etrangere, string> = { en: "since", es: "desde(?: el)?", pt: "desde", de: "seit", it: "dal?", nl: "sinds|vanaf" };
const DISPO: Record<Etrangere, [string, string]> = {
  en: ["available|availability|start date|starting", "immediately|immediate|right away|asap|now|as soon as possible"], es: ["disponible|disponibilidad|incorporacion", "inmediatamente|inmediata|inmediato|de inmediato|ya|ahora"],
  pt: ["disponivel|disponibilidade|inicio", "imediatamente|imediata|imediato|de imediato|ja|agora"], de: ["verfugbar|verfugbarkeit|eintrittstermin", "sofort|ab sofort|umgehend"],
  it: ["disponibile|disponibilita", "subito|immediata|immediatamente|da subito"], nl: ["beschikbaar|beschikbaarheid|inzetbaar", "direct|per direct|onmiddellijk|meteen"],
};
/** Permis de conduire européens. Les permis américains (« Class A », « CDL ») n'ont pas les mêmes catégories : jamais convertis. */
const PERMIS: Record<Etrangere, string> = {
  en: "driving licen[cs]e(?: categor(?:y|ies))?", es: "(?:carnet|permiso|licencia) de conducir(?: tipo| clase)?", pt: "carta de conducao(?: categoria)?",
  de: "fuhrerschein(?:e)?(?: der)?(?: klassen?)?", it: "patent[ei](?: di guida)?(?: categoria| cat\\.?)?", nl: "rijbewijs(?: categorie)?",
};
const ANNEES: Record<Etrangere, string> = {
  en: "(\\d{1,2})\\+?\\s*years?(?:'|’)?(?: of)?(?: \\w+)? experience", es: "(\\d{1,2})\\s*anos? de experiencia", pt: "(\\d{1,2})\\s*anos? de experiencia", de: "(\\d{1,2})\\s*jahre?n?\\s*(?:berufs)?erfahrung", it: "(\\d{1,2})\\s*ann[io] di esperienza", nl: "(\\d{1,2})\\s*jaar\\s*(?:werk)?ervaring",
};
const IMMEDIAT_DEMANDE: Record<Etrangere, string> = { en: "immediate start|asap|urgent(?:ly)?", es: "incorporacion inmediata|urgente", pt: "inicio imediato|urgente", de: "ab sofort|dringend", it: "inizio immediato|urgente", nl: "per direct|dringend|direct" };

const DATE_FR = `(?:(?:(?:${MOIS_FR.join("|")})\\s+|\\d{1,2}\\s*[/.-]\\s*)?(?:19|20)\\d{2})`;

/**
 * Réécrit les repères d'un texte étranger en français. Les lignes sont conservées une à une.
 * Le résultat est normalisé (sans accents), sauf les lignes sans aucun repère, gardées telles quelles (nom, prénom).
 */
export function francisser(texte: string, langue: Langue): string {
  if (langue === "fr") return texte;
  const l = langue;
  const mois = MOIS[l].split(" ").map((x) => x.split("|"));
  const reMois = new RegExp(`(?<![a-z])(${mois.flat().sort((a, b) => b.length - a.length).join("|")})\\.?,?\\s+(?:(?:de|del|di)\\s+)?((?:19|20)\\d{2})(?!\\d)`, "g");
  const numMois = new Map(mois.flatMap((f, i) => f.map((x) => [x, i] as const)));
  const [dispo, sofort] = DISPO[l];
  return texte.split("\n").map((ligne) => {
    let t = prep(ligne.replace(/^[\s•·▪●■◦*–-]+/, ""));
    const depart = t;
    const titre = TITRE_DE[l].get(t.replace(/[\s:]+$/, ""));
    if (titre) return titre;
    const prenom = /^(?:first name|given name|nombre|vorname|nome|voornaam)\s*:\s*/.exec(t);
    if (prenom) return `Prénom : ${ligne.slice(ligne.indexOf(":") + 1).trim().split(/\s+/)[0] ?? ""}`;
    t = t.replace(reMois, (_, m: string, a: string) => `${MOIS_FR[numMois.get(m)!]} ${a}`);
    t = t.replace(new RegExp(`(${DATE_FR})\\s*(?:-|(?<=\\s)(?:${JUSQUE[l]})(?=\\s))\\s*(?:the\\s+|el\\s+)?(?:${MAINTENANT[l]})(?![a-z])`, "g"), "$1 - aujourd'hui");
    t = t.replace(new RegExp(`(${DATE_FR})\\s+(?:${JUSQUE[l]})\\s+(?=${DATE_FR})`, "g"), "$1 - ");
    t = t.replace(new RegExp(`(?<![a-z])(?:from|von|van|dal|del|de|da)\\s+(?=${DATE_FR}\\s*-)`, "g"), "");
    t = t.replace(new RegExp(`(?<![a-z])(?:${DEPUIS[l]})\\s+(?=${DATE_FR}(?!\\s*-\\s*(?:\\d|[a-z])))`, "g"), "depuis ");
    t = t.replace(new RegExp(`(?<![a-z])(?:${PERMIS[l]})\\s*:?\\s*(?=(?:am|a1|a2|a|b|be|c1e|c1|ce|c|d1|de|d)(?![a-z0-9]))`, "g"), "permis ");
    t = t.replace(new RegExp(ANNEES[l], "g"), "$1 ans d'experience");
    if (new RegExp(`(?<![a-z])(?:${dispo})(?![a-z])`).test(t)) {
      const d = t.match(/(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*((?:20)?\d{2})(?!\d)/);
      const m = t.match(new RegExp(`(${MOIS_FR.join("|")}) (20\\d{2})`));
      if (new RegExp(`(?<![a-z])(?:${sofort})(?![a-z])`).test(t)) t += " ; disponible immediatement";
      // Anglais : 03/04 peut être le 3 avril ou le 4 mars. Ambigu : on ne devine pas.
      else if (d && !(l === "en" && +d[1]! <= 12 && +d[2]! <= 12 && d[1] !== d[2])) t = t.replace(d[0], "") + (+d[2]! > 12 ? ` ; disponible le ${d[2]}/${d[1]}/${d[3]}` : ` ; disponible le ${d[1]}/${d[2]}/${d[3]}`);
      else if (m) t += ` ; disponible a partir de ${m[1]} ${m[2]}`;
    } else t = t.replace(new RegExp(`(?<![a-z])(?:${IMMEDIAT_DEMANDE[l]})(?![a-z])`, "g"), "urgent");
    t = t.replace(RE_METIERS[l], (tout: string, terme: string) => TERMES[l].get(terme) ?? TERMES[l].get(terme.replace(/[\s/-]+/g, " ")) ?? tout);
    return t === depart ? ligne : t;
  }).join("\n");
}
