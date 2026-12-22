/**
 * Mails de candidature : trouve les CV en pièce jointe et range la candidature (réponse à une annonce ou spontanée).
 * Lit un message brut (.eml, RFC 822) ou le format JSON de Brevo (Inbound parsing). Aucun lien du mail n'est suivi.
 */
import PostalMime from "postal-mime";
import { norm } from "../agent/texte.js";

export type TypeCandidature = "annonce" | "spontanee" | "inconnue";
export interface PieceJointe { nom: string; octets: Uint8Array }
export interface MailLu { objet: string; corps: string; destinataires: string[]; pieces: PieceJointe[] }

export const LIMITES_MAIL = { maxOctets: 25 * 1024 * 1024, maxPieces: 10 } as const;

const EXT_CV = /\.(?:pdf|docx|odt|html?|txt|jpe?g|png)$/i;
const EXT_IMAGE = /\.(?:jpe?g|png)$/i;
const NOM_CV = /\b(?:cv|curriculum|resume|lebenslauf)\b/;
const NOM_AUTRE = /\b(?:lettre|motivation|lm|cover|diplome|certificat|attestation|rib|facture|devis|logo|signature|image\d+)\b/;
const mots = (nom: string) => norm(nom.replace(/\.[^.]+$/, "")).replace(/[_\-.]+/g, " ");

/** Une pièce jointe peut-elle être un CV ? Le contenu est revérifié ensuite (ressembleACv). */
export function pieceCandidate(nom: string): boolean {
  if (!EXT_CV.test(nom)) return false;
  const m = mots(nom);
  if (NOM_CV.test(m)) return true;
  // Une image sans « CV » dans le nom est presque toujours un logo de signature.
  return !NOM_AUTRE.test(m) && !EXT_IMAGE.test(nom);
}

const SECTIONS = [/experiences?|parcours|emplois?|work history|berufserfahrung|experiencia|esperienz/, /formations?|diplomes?|etudes|education|ausbildung|formacion|formazione/, /competences?|savoir[ -]faire|skills|kenntnisse|competencias|competenze/, /langues?|permis|caces|habilitations?|loisirs|centres d.interet/];
/** Au moins deux rubriques d'un CV : écarte factures, contrats et plaquettes reçus dans la même boîte. */
export function ressembleACv(texte: string): boolean {
  const t = norm(texte);
  if (/\b(?:facture n|total ttc|montant ttc|iban|conditions generales de vente)\b/.test(t)) return false;
  return SECTIONS.filter((s) => s.test(t)).length >= 2;
}

export function typeCandidature(objet: string, corps: string): TypeCandidature {
  const o = norm(objet), c = norm(corps).slice(0, 3000);
  if (/spontane/.test(o)) return "spontanee";
  const annonce = /\b(?:offre|annonce|ref|reference|votre recherche|poste de|poste d'|application for|bewerbung als)\b/;
  if (annonce.test(o)) return "annonce";
  if (/candidature spontanee|spontanement/.test(c)) return "spontanee";
  if (/\b(?:votre|vos|l'|cette) ?(?:offre|annonce)s?\b|suite a votre annonce/.test(c)) return "annonce";
  return "inconnue";
}

export async function lireMailBrut(brut: Uint8Array): Promise<MailLu> {
  const m = await PostalMime.parse(brut);
  const adresses = [...(m.to ?? []), ...(m.cc ?? []), ...(m.bcc ?? [])].flatMap((a) => (a.address ? [a.address] : (a.group ?? []).map((g) => g.address)));
  if (m.deliveredTo) adresses.push(m.deliveredTo);
  return {
    objet: m.subject ?? "", corps: m.text ?? "", destinataires: adresses.filter((a): a is string => !!a),
    pieces: m.attachments.filter((a) => a.filename && pieceCandidate(a.filename)).slice(0, LIMITES_MAIL.maxPieces)
      .map((a) => ({ nom: a.filename!, octets: typeof a.content === "string" ? new TextEncoder().encode(a.content) : new Uint8Array(a.content) })),
  };
}

export interface PieceBrevo { nom: string; jeton: string; taille: number }
export interface MailBrevo { objet: string; corps: string; destinataires: string[]; pieces: PieceBrevo[] }

/** Format documenté par Brevo : { items: [{ Subject, RawTextBody, Recipients, To, Cc, Attachments: [{ Name, ContentLength, DownloadToken }] }] }. */
export function lireBrevo(json: unknown): MailBrevo[] {
  const items = (json as { items?: unknown })?.items;
  if (!Array.isArray(items)) return [];
  const txt = (x: unknown) => (typeof x === "string" ? x : "");
  const liste = (x: unknown): Record<string, unknown>[] => (Array.isArray(x) ? x.filter((y) => y && typeof y === "object") : []);
  return items.slice(0, 20).filter((i) => i && typeof i === "object").map((i: Record<string, unknown>) => ({
    objet: txt(i.Subject), corps: txt(i.RawTextBody),
    destinataires: [...(Array.isArray(i.Recipients) ? i.Recipients.map(txt) : []), ...[...liste(i.To), ...liste(i.Cc)].map((a) => txt(a.Address))].filter(Boolean),
    pieces: liste(i.Attachments).map((a) => ({ nom: txt(a.Name), jeton: txt(a.DownloadToken), taille: Number(a.ContentLength) || 0 }))
      .filter((p) => p.jeton && pieceCandidate(p.nom)).slice(0, LIMITES_MAIL.maxPieces),
  }));
}

/** « cv-<32 caractères>@… » : le code secret désigne la société. */
export function codesReception(destinataires: readonly string[]): string[] {
  return [...new Set(destinataires.flatMap((d) => d.toLowerCase().match(/\bcv-([0-9a-f]{32})@/)?.[1] ?? []))];
}
