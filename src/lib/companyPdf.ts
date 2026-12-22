import type { CellHookData } from "jspdf-autotable";
import { googleMapsUrl, linkedInLinks, whatTheyDo, type Company } from "./companies";
import { fileName } from "./companySheet";
import { BAND, drawBand, drawFooter, INK, layOut, loadFonts, picture, plain, SOFT, today } from "./pdfStyle";

const siteName = (url?: string) => (url ? new URL(url).hostname.replace(/^www\./, "") : "");

/** Makes a PDF table in the browser and downloads it. */
export async function downloadPdf(companies: Company[], label: string) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4", compress: true });
  const canShow = await loadFonts(pdf);
  const margin = 36;
  drawBand(pdf, label, "COMPANIES", margin, canShow);
  pdf.setFont("sans", "normal").setFontSize(9.5).setTextColor(SOFT);
  pdf.text(`${companies.length} ${companies.length === 1 ? "company" : "companies"}. Made on ${today()}. Click a name to open it in Google Maps.`, margin, BAND + 24);

  // Target companies come from Wikidata and have a staff number. Map companies have a phone number.
  const targets = companies.some((c) => c.employees);
  const needsPicture = ({ cell }: CellHookData) => cell.section === "body" && !canShow(String(cell.raw));
  autoTable(pdf, {
    startY: BAND + 38,
    margin: { left: margin, right: margin, top: margin, bottom: 40 },
    head: [["Company", "What they do", "Website", "Founder", "LinkedIn", targets ? "People (about)" : "Phone", "Address"]],
    body: companies.map((c) => [
      `${c.name}\n${c.type[0].toUpperCase()}${c.type.slice(1)}`,
      plain(whatTheyDo(c)),
      siteName(c.website),
      c.founders ? `${c.founders.map((f) => f.name).join(", ")}${c.brand ? " (brand)" : ""}` : "",
      linkedInLinks(c).map((l) => l.label).join(", "),
      (targets ? c.employees?.toLocaleString("en-US") : c.phone) ?? "",
      c.address,
    ]),
    theme: "striped",
    rowPageBreak: "avoid",
    styles: { font: "sans", fontStyle: "normal", fontSize: 8, cellPadding: 6, textColor: INK, overflow: "linebreak" },
    headStyles: { font: "serif", fontStyle: "normal", fontSize: 11, fillColor: "#0b0b0d", textColor: "#ffffff" },
    alternateRowStyles: { fillColor: "#f5f5f4" },
    columnStyles: { 0: { cellWidth: 145 }, 1: { cellWidth: 180 }, 2: { cellWidth: 110 }, 3: { cellWidth: 80 }, 4: { cellWidth: 75 }, 5: { cellWidth: 80 } },
    didParseCell: (data) => {
      if (!needsPicture(data)) return;
      // Same number of lines as the picture, so the row is tall enough for it.
      const width = (typeof data.cell.styles.cellWidth === "number" ? data.cell.styles.cellWidth : 99) - 12;
      data.cell.text = layOut(String(data.cell.raw), width, 8).lines.map(() => " ");
      data.cell.styles.minCellHeight = data.cell.text.length * 8 * 1.35 + 12;
    },
    didDrawCell: (data) => {
      const { cell, column, row } = data;
      if (needsPicture(data)) {
        const drawn = picture(String(cell.raw), cell.width - 12, 8);
        pdf.addImage(drawn.data, "PNG", cell.x + 6, cell.y + 6, cell.width - 12, drawn.height);
      }
      if (cell.section !== "body") return;
      const company = companies[row.index];
      const url = column.index === 0 ? googleMapsUrl(company) : column.index === 2 ? company.website : column.index === 4 ? linkedInLinks(company)[0]?.url : undefined;
      if (url) pdf.link(cell.x, cell.y, cell.width, cell.height, { url });
    },
  });
  drawFooter(pdf, `${targets ? "From Wikidata and company websites." : "Company data © OpenStreetMap contributors."} Check details before you use them.`, margin);
  pdf.setProperties({ title: `Companies: ${label}` });
  await pdf.save(fileName(label, "pdf"), { returnPromise: true });
}
