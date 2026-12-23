import { googleMapsUrl, linkedInLinks, whatTheyDo, type Company } from "./companies";

export const fileName = (label: string, type: "xlsx" | "pdf") =>
  `${/^companies/i.test(label) ? "" : "companies-"}${label.replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 60)}.${type}`;

/** Makes a real Excel file in the browser and downloads it. */
export async function downloadSheet(companies: Company[], label: string) {
  const { default: writeExcelFile } = await import("write-excel-file/browser");
  const titles = ["Company", "What they do", "Type", "Website", "Founder", "LinkedIn", "LinkedIn page of", "Phone", "Address", "Opening hours", "Google Maps", "Location", "Employees (about)"];
  const widths = [32, 48, 18, 34, 28, 48, 24, 22, 44, 28, 40, 30, 18];
  const rows = companies.map((c) => [
    c.name,
    whatTheyDo(c),
    c.type,
    c.website,
    c.founders?.map((f) => f.name).join(", "),
    linkedInLinks(c).map((l) => l.url).join(", "),
    linkedInLinks(c).map((l) => l.label).join(", "),
    c.phone,
    c.address,
    c.hours,
    googleMapsUrl(c),
    c.place,
    c.employees?.toLocaleString("en-US"),
  ]);
  const text = (value?: string) => (value ? { value, type: String } : null);
  const sheet = [titles.map((value) => ({ value, type: String, fontWeight: "bold" as const })), ...rows.map((row) => row.map(text))];
  await writeExcelFile(sheet, { columns: widths.map((width) => ({ width })), stickyRowsCount: 1, sheet: "Companies" }).toFile(fileName(label, "xlsx"));
}
