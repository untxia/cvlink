/**
 * Lecture des fichiers Word (.docx) et OpenDocument (.odt), sans exécuter ni suivre quoi que ce soit.
 * Une archive est refusée si elle est démesurée une fois décompressée (« bombe » ZIP).
 */
import { unzipSync, strFromU8 } from "fflate";
import { CvRejete } from "./receive.js";

const MAX_DECOMPRESSE = 20 * 1024 * 1024;
const PARTIES = /^(?:word\/(?:document|header\d*|footer\d*)\.xml|content\.xml)$/;

const ENTITES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
function decoder(s: string): string {
  return s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (tout, dec, hex, nom) => {
    const code = dec ? Number(dec) : hex ? parseInt(hex, 16) : null;
    if (code !== null) return code > 31 && code <= 0x10ffff ? String.fromCodePoint(code) : " ";
    return ENTITES[nom] ?? tout;
  });
}

function texteWord(xml: string): { texte: string; caches: number } {
  let caches = 0;
  const propre = xml
    // Les zones de texte sont écrites deux fois : on ne garde pas la copie de secours.
    .replace(/<mc:Fallback>[\s\S]*?<\/mc:Fallback>/g, "")
    // Texte supprimé (suivi des modifications) et codes de champ : jamais lus.
    .replace(/<w:del [\s\S]*?<\/w:del>/g, "")
    .replace(/<w:instrText[\s\S]*?<\/w:instrText>/g, "")
    .replace(/<w:r(?: [^>]*)?>(?:(?!<\/w:r>)[\s\S])*<\/w:r>/g, (r) => {
      const proprietes = r.match(/<w:rPr>[\s\S]*?<\/w:rPr>/)?.[0] ?? "";
      const taille = Number(proprietes.match(/<w:sz w:val="(\d+)"/)?.[1] ?? 20);
      const cache = /<w:vanish(?:\/>| (?!w:val="(?:0|false)"))/.test(proprietes) || /<w:color w:val="FFFFFF"/i.test(proprietes) && !/<w:(?:shd|highlight)/.test(proprietes) || taille < 6;
      if (!cache) return r;
      // Blanc : souvent un titre sur bandeau coloré. On garde le texte, mais on le signale.
      const blancSeul = /<w:color w:val="FFFFFF"/i.test(proprietes) && taille >= 6 && !/<w:vanish/.test(proprietes);
      caches += r.replace(/<[^>]+>/g, "").trim().length;
      return blancSeul ? r : "";
    });
  const texte = propre
    .replace(/<w:tab(?: [^>]*)?\/>/g, "\t")
    .replace(/<w:(?:br|cr)(?: [^>]*)?\/>/g, "\n")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<[^>]+>/g, "");
  return { texte: decoder(texte), caches };
}

function texteOdt(xml: string): string {
  const corps = xml.match(/<office:body>[\s\S]*<\/office:body>/)?.[0] ?? "";
  return decoder(corps
    .replace(/<text:tracked-changes>[\s\S]*?<\/text:tracked-changes>/g, "")
    .replace(/<text:tab\/>/g, "\t").replace(/<text:s(?: [^>]*)?\/>/g, " ").replace(/<text:line-break\/>/g, "\n")
    .replace(/<\/text:(?:p|h)>/g, "\n").replace(/<[^>]+>/g, ""));
}

export function lireOffice(data: Uint8Array): { format: "docx" | "odt"; texte: string; caches: number } {
  let total = 0;
  let parties: Record<string, Uint8Array>;
  try {
    parties = unzipSync(data, {
      filter: (f) => {
        if (!PARTIES.test(f.name)) return false;
        total += f.originalSize;
        if (total > MAX_DECOMPRESSE) throw new CvRejete("trop_gros", "Document trop volumineux une fois ouvert.");
        return true;
      },
    });
  } catch (e) {
    if (e instanceof CvRejete) throw e;
    throw new CvRejete("illisible", "Document Word abîmé ou protégé.");
  }
  const nettoyer = (t: string) => t.replace(/\u00a0/g, " ").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

  if (parties["word/document.xml"]) {
    // En-tête d'abord : le nom du candidat y est souvent. Le même en-tête répété n'est lu qu'une fois.
    const noms = Object.keys(parties).sort((a, b) => rang(a) - rang(b) || a.localeCompare(b));
    const morceaux: string[] = [];
    let caches = 0;
    for (const n of noms) {
      const r = texteWord(strFromU8(parties[n]!));
      caches += r.caches;
      const t = nettoyer(r.texte);
      if (t && !morceaux.includes(t)) morceaux.push(t);
    }
    return { format: "docx", texte: morceaux.join("\n"), caches };
  }
  if (parties["content.xml"]) return { format: "odt", texte: nettoyer(texteOdt(strFromU8(parties["content.xml"]))), caches: 0 };
  throw new CvRejete("format_non_pris_en_charge", "Archive non reconnue : envoyez le CV en PDF, Word (.docx) ou image.");
}
const rang = (n: string) => (n.includes("header") ? 0 : n.includes("document") ? 1 : 2);
