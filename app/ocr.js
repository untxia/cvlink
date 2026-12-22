/** Lecture des scans et photos dans le navigateur : l'image ne part vers aucun service extérieur. Les outils se chargent au premier scan. */
const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/";
const TESS = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/";
const MAX_PAGES = 5;
let outil = null, file = Promise.resolve();

async function lecteur() {
  outil ??= (async () => {
    const { createWorker } = (await import(TESS + "tesseract.esm.min.js")).default;
    return createWorker("fra", 1, { workerPath: TESS + "worker.min.js", corePath: "https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1", langPath: "https://cdn.jsdelivr.net/npm/@tesseract.js-data/fra@1.0.0/4.0.0_best_int" });
  })();
  try { return await outil; } catch (e) { outil = null; throw new Error("L'outil de lecture des scans n'a pas pu se charger. Vérifiez Internet et réessayez."); }
}
async function pagesPdf(blob) {
  const pdfjs = await import(PDFJS + "pdf.min.mjs");
  // Le navigateur refuse un programme venu d'un autre site : on le charge, puis on le lance d'ici.
  if (!pdfjs.GlobalWorkerOptions.workerPort) pdfjs.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([await (await fetch(PDFJS + "pdf.worker.min.mjs")).text()], { type: "text/javascript" }));
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false }).promise;
  const images = [];
  for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n++) {
    const page = await doc.getPage(n), base = page.getViewport({ scale: 1 });
    const vue = page.getViewport({ scale: Math.min(3, 1800 / base.width) }), toile = document.createElement("canvas");
    toile.width = vue.width; toile.height = vue.height;
    await page.render({ canvasContext: toile.getContext("2d"), viewport: vue }).promise;
    images.push(toile);
  }
  await doc.destroy();
  return images;
}
/** Renvoie le texte du scan (PDF ou image). Un scan à la fois, pour ménager l'appareil. */
export function lireScan(blob) {
  const travail = file.then(async () => {
    const pdf = new TextDecoder("latin1").decode(await blob.slice(0, 1024).arrayBuffer()).includes("%PDF-");
    const images = pdf ? await pagesPdf(blob) : [blob], w = await lecteur(), textes = [];
    for (const i of images) textes.push((await w.recognize(i)).data.text);
    return textes.join("\n").trim();
  });
  file = travail.catch(() => undefined);
  return travail;
}
