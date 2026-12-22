import type { jsPDF } from "jspdf";

export const INK = "#1c1917";
export const SOFT = "#57534e";
const FONTS = { thin: "crimson-pro-extralight", serif: "crimson-pro-light", light: "inter-light", sans: "inter-regular" } as const;
export type Font = keyof typeof FONTS;
const SCALE = 4; // Pixels per point, so pictures stay sharp in print.
export const LINE = 1.35;

/** Special hyphens and spaces, which AI often writes, become ordinary ones that every font has. */
export const plain = (text: string) => text.replace(/[\u2010\u2011]/g, "-").replace(/[\u00a0\u2007\u2009\u202f]/g, " ");

const files = new Map<Font, Promise<string>>();
function readFont(font: Font) {
  const file = files.get(font) ?? fetch(`/fonts/${FONTS[font]}.ttf`).then(async (r) => {
    if (!r.ok) throw new Error(`Font returned ${r.status}`);
    const bytes = new Uint8Array(await r.arrayBuffer());
    let text = "";
    for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(text);
  });
  files.set(font, file);
  file.catch(() => files.delete(font)); // The next click tries again.
  return file;
}

/** Adds the light serif and light sans fonts, and tells which text they can show. */
export async function loadFonts(pdf: jsPDF) {
  const names = Object.keys(FONTS) as Font[];
  const data = await Promise.all(names.map(readFont));
  const letters = names.map((font, i) => {
    pdf.addFileToVFS(`${font}.ttf`, data[i]);
    pdf.addFont(`${font}.ttf`, font, "normal");
    return (pdf.setFont(font, "normal").getFont() as unknown as { metadata: { cmap: { unicode: { codeMap: Record<number, number> } } } }).metadata.cmap.unicode.codeMap;
  });
  return (text: string) => [...text].every((c) => c === "\n" || letters.every((map) => map[c.codePointAt(0)!]));
}

/** Splits text into lines that fit, using the computer's own fonts, which cover every script. */
export function layOut(text: string, width: number, size: number) {
  const pen = document.createElement("canvas").getContext("2d")!;
  const font = `${size * SCALE}px "Helvetica Neue", Arial, sans-serif`;
  pen.font = font;
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      const longer = line ? `${line} ${word}` : word;
      if (line && pen.measureText(longer).width > width * SCALE) {
        lines.push(line);
        line = word;
      } else line = longer;
    }
    lines.push(line);
  }
  return { lines, font, width: Math.max(...lines.map((l) => pen.measureText(l).width)) / SCALE };
}

/** Draws text as a picture, for scripts the PDF fonts don't have, such as Hindi. */
export function picture(text: string, width: number, size: number, color = INK) {
  const { lines, font } = layOut(text, width, size);
  const canvas = document.createElement("canvas");
  const height = lines.length * size * LINE;
  canvas.width = Math.ceil(width * SCALE);
  canvas.height = Math.ceil(height * SCALE);
  const pen = canvas.getContext("2d")!;
  pen.font = font;
  pen.fillStyle = color;
  pen.textBaseline = "top";
  lines.forEach((line, i) => pen.fillText(line, 0, (i * LINE + 0.1) * size * SCALE));
  return { data: canvas.toDataURL("image/png"), height };
}

export const BAND = 92;

/** The dark band at the top: a serif name, a thin line, then light capitals. */
export function drawBand(pdf: jsPDF, name: string, title: string, margin: number, canShow: (text: string) => boolean) {
  const page = pdf.internal.pageSize.getWidth();
  pdf.setFillColor("#0b0b0d").rect(0, 0, page, BAND, "F");
  const own = canShow(name);
  const widthAt = (size: number) => (own ? pdf.setFont("thin", "normal").setFontSize(size).getTextWidth(name) : layOut(name, 10_000, size * 0.8).width);
  const titleAt = (size: number) => pdf.setFont("light", "normal").setFontSize(size * 0.78).getTextWidth(title) + title.length * size * 0.05;
  let size = 34;
  while (size > 12 && widthAt(size) + titleAt(size) + size * 1.3 > page - margin * 2) size -= 1;
  const base = BAND / 2 + size * 0.3;
  const width = widthAt(size);
  if (own) pdf.setFont("thin", "normal").setFontSize(size).setTextColor("#ffffff").text(name, margin, base);
  else {
    const drawn = picture(name, width + 4, size * 0.8, "#ffffff");
    pdf.addImage(drawn.data, "PNG", margin, base - size * 0.8, width + 4, drawn.height);
  }
  const line = margin + width + size * 0.6;
  pdf.setDrawColor("#a8a29e").setLineWidth(0.6).line(line, base - size * 0.95, line, base + size * 0.28);
  pdf.setFont("light", "normal").setFontSize(size * 0.78).setTextColor("#ffffff").text(title, line + size * 0.6, base, { charSpace: size * 0.05 });
}

export function drawFooter(pdf: jsPDF, note: string, margin: number) {
  const pages = pdf.getNumberOfPages();
  const bottom = pdf.internal.pageSize.getHeight() - 20;
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    pdf.setFont("sans", "normal").setFontSize(7.5).setTextColor(SOFT).text(note, margin, bottom);
    pdf.text(`Page ${page} of ${pages}`, pdf.internal.pageSize.getWidth() - margin, bottom, { align: "right" });
  }
}

export const today = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
