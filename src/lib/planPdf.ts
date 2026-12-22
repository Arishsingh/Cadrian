import { EFFORT } from "./analyse";
import type { FullPlan } from "./planCompany";
import { BAND, drawBand, drawFooter, INK, LINE, loadFonts, picture, plain, SOFT, today, type Font } from "./pdfStyle";

/** Makes a PDF of one company's plan in the browser and downloads it. */
export async function downloadPlan(plan: FullPlan) {
  const { company, items, steps, ai, overview, areas, pitch }: FullPlan = JSON.parse(plain(JSON.stringify(plan)));
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "pt", format: "a4", compress: true });
  const canShow = await loadFonts(pdf);
  const margin = 44;
  const width = pdf.internal.pageSize.getWidth() - margin * 2;
  const bottom = pdf.internal.pageSize.getHeight() - 44;
  let y = BAND + 34;

  type Style = { font?: Font; size?: number; color?: string; x?: number; w?: number };
  const lines = (text: string, { font = "sans", size = 9.5, w = width }: Style) => pdf.setFont(font, "normal").setFontSize(size).splitTextToSize(text, w) as string[];
  const heightOf = (text: string, style: Style = {}) => lines(text, style).length * (style.size ?? 9.5) * LINE;
  /** Writes text at y and returns its height. */
  const write = (text: string, top: number, style: Style = {}) => {
    const { font = "sans", size = 9.5, color = INK, x = margin, w = width } = style;
    if (!canShow(text)) {
      const drawn = picture(text, w, size, color);
      pdf.addImage(drawn.data, "PNG", x, top, w, drawn.height);
      return drawn.height;
    }
    const split = lines(text, style);
    pdf.setFont(font, "normal").setFontSize(size).setTextColor(color).text(split, x, top + size, { lineHeightFactor: LINE });
    return split.length * size * LINE;
  };
  const room = (needed: number) => {
    if (y + needed <= bottom) return;
    pdf.addPage();
    y = 50;
  };
  const heading = (text: string, next: number) => {
    room(40 + next);
    y += write(text, y, { font: "thin", size: 26 }) + 8;
  };

  drawBand(pdf, company.name, "AI PLAN", margin, canShow);
  const facts = [company.type.charAt(0).toUpperCase() + company.type.slice(1), company.place, company.employees && `About ${company.employees.toLocaleString("en-US")} people`, company.website && new URL(company.website).hostname.replace(/^www\./, "")];
  y += write(facts.filter(Boolean).join("   "), y, { color: SOFT, size: 9 }) + 26;

  const gap = 24;
  const half = (width - gap) / 2;
  const right = { x: margin + half + gap, w: half };
  const blocks = items.map((o, i) => ({
    title: `${i + 1}. ${o.title}`,
    left: [[`${o.solution}.`, INK], [`${EFFORT[o.effort]} effort to build. AI could handle about ${o.automation}% of this task.`, SOFT]] as const,
    right: [["Why it could fit", o.source], ...(o.worksWith ? [["Works with", o.worksWith]] : []), ["A person still checks", o.humanCheck]],
  }));
  const blockHeight = (b: (typeof blocks)[number]) =>
    Math.max(
      heightOf(b.title, { font: "serif", size: 15, w: half }) + 4 + b.left.reduce((sum, [t]) => sum + heightOf(t, { w: half }) + 5, 0),
      b.right.reduce((sum, [label, t]) => sum + heightOf(label, { size: 8 }) + heightOf(t, { w: half }) + 6, 0),
    ) + 24;

  heading("What they do", heightOf(overview.summary, { size: 11 }));
  y += write(overview.summary, y, { size: 11 }) + 6;
  y += write(`Who they serve: ${overview.customers}`, y, { color: SOFT }) + 28;

  const areaHeight = (a: (typeof areas)[number]) => heightOf(a.name, { font: "serif", size: 15 }) + Math.max(heightOf(a.today, { w: half }), heightOf(a.withAI, { w: half })) + 8 * LINE + 26;
  heading("How AI can fit into their business", areaHeight(areas[0]));
  for (const a of areas) {
    room(areaHeight(a));
    pdf.setDrawColor("#d6d3d1").setLineWidth(0.5).line(margin, y, margin + width, y);
    const top = y;
    y += 10;
    y += write(a.name, y, { font: "serif", size: 15 }) + 3;
    write("How it usually works today", y, { size: 8, color: SOFT });
    y += write("With AI", y, { size: 8, color: SOFT, ...right });
    write(a.today, y, { w: half });
    write(a.withAI, y, right);
    y = top + areaHeight(a);
  }
  y += 10;
  const stepHeight = (s: (typeof steps)[number]) => heightOf(s.title, { font: "serif", size: 15, w: width - 34 }) + heightOf(s.detail, { w: width - 34 }) + 18;
  room(stepHeight(steps[0]) + 30);
  y += write("Four steps to bring it in", y, { font: "serif", size: 18 }) + 10;
  steps.forEach((s, i) => {
    room(stepHeight(s));
    const inner = { x: margin + 34, w: width - 34 };
    write(String(i + 1), y - 5, { font: "thin", size: 26, color: "#92291f" });
    y += write(s.title, y, { font: "serif", size: 15, ...inner }) + 2;
    y += write(s.detail, y, inner) + 16;
  });

  y += 14;

  heading("What we can build for them", blockHeight(blocks[0]));
  for (const b of blocks) {
    const tall = blockHeight(b);
    room(tall);
    pdf.setDrawColor("#d6d3d1").setLineWidth(0.5).line(margin, y, margin + width, y);
    let a = y + 10;
    a += write(b.title, a, { font: "serif", size: 15, w: half }) + 4;
    for (const [t, color] of b.left) a += write(t, a, { color, w: half }) + 5;
    let c = y + 12;
    for (const [label, t] of b.right) {
      c += write(label, c, { size: 8, color: SOFT, ...right });
      c += write(t, c, right) + 6;
    }
    y += tall;
  }

  y += 18;
  const body = { font: "sans" as const, size: 10.5, x: margin + 20, w: width - 40 };
  const subject = { font: "serif" as const, size: 16, x: margin + 20, w: width - 40 };
  const pitchHeight = heightOf(pitch.subject, subject) + heightOf(pitch.body, body) + 50;
  heading("The pitch", pitchHeight);
  pdf.setFillColor("#f5f5f4").rect(margin, y, width, pitchHeight - 4, "F");
  y += 18;
  y += write(pitch.subject, y, subject) + 8;
  y += write(pitch.body, y, body);

  drawFooter(pdf, `Made on ${today()}. ${ai ? "Suggested by AI from public facts and their website." : "Ready-made ideas for this type of company."} Ask the company before you build.`, margin);
  pdf.setProperties({ title: `AI plan for ${company.name}` });
  await pdf.save(`plan-${company.name.replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 60)}.pdf`, { returnPromise: true });
}
