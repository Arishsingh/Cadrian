export type Opportunity = {
  title: string;
  solution: string;
  humanCheck: string;
  /** Assumed share of the task AI can take on, 0-100. */
  automation: number;
  /** 1 low, 2 medium, 3 high. */
  effort: 1 | 2 | 3;
  /** Hours per week stated by the client; null when they gave none. */
  hours: number | null;
  source: string;
  /** The kinds of systems it would usually connect to. */
  worksWith?: string;
};

type Rule = Omit<Opportunity, "hours" | "source"> & { match: RegExp };

const RULES: Rule[] = [
  { match: /invoice|receipt|accounts payable/i, title: "Invoices", solution: "Read invoices, extract details and flag mismatches", humanCheck: "Finance approves before payment", automation: 60, effort: 2 },
  { match: /remind|follow[- ]?up/i, title: "Reminders", solution: "Send timed reminders and record the replies", humanCheck: "Staff handle unusual replies", automation: 70, effort: 1 },
  { match: /email|inbox|support ticket|customer question/i, title: "Email triage", solution: "Sort messages and draft replies", humanCheck: "Staff approve replies before sending", automation: 50, effort: 2 },
  { match: /phone|calls?\b|booking|appointment|schedul/i, title: "Bookings", solution: "Handle routine bookings and update the calendar", humanCheck: "Complex requests go to a person", automation: 40, effort: 3 },
  { match: /report|spreadsheet|dashboard/i, title: "Reporting", solution: "Collect the data and draft a regular report", humanCheck: "Report owner checks the numbers", automation: 60, effort: 1 },
  { match: /contract|legal|compliance/i, title: "Document review", solution: "Find key terms and flag unusual clauses", humanCheck: "A qualified reviewer makes every decision", automation: 30, effort: 3 },
  { match: /\bforms?\b|data entry|\btyp(e|ing)\b|paperwork/i, title: "Data entry", solution: "Read documents and fill in matching fields", humanCheck: "Staff check low-confidence fields", automation: 60, effort: 2 },
];

export const EFFORT = { 1: "Low", 2: "Medium", 3: "High" } as const;
export const EFFORT_COLOR = { 1: "#9dbb95", 2: "#7ea6ea", 3: "#c4633f" } as const;

export function hoursSaved(o: Opportunity): number | null {
  return o.hours === null ? null : Math.round((o.hours * o.automation) / 10) / 10;
}

/** Most time saved for the least effort comes first. Without hours, the share AI could take on is used. */
export function rank(items: Opportunity[]) {
  const timed = items.some((o) => o.hours !== null);
  const score = (o: Opportunity) => (timed ? (hoursSaved(o) ?? 0) : o.automation) / o.effort;
  return [...items].sort((a, b) => score(b) - score(a));
}

/** Keyword matching. Used for typical tasks, and as the backup when the AI can't answer. */
export function analyse(notes: string): Opportunity[] {
  const found = new Map<string, Opportunity>();
  for (const sentence of notes.split(/(?<=[.!?])\s+|\n+/)) {
    const rule = RULES.find((r) => r.match.test(sentence));
    if (!rule) continue;
    const m = sentence.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)\s*(?:a|per|each|every|\/)\s*week/i);
    const hours = m ? Number(m[1]) : null;
    const old = found.get(rule.title);
    if (old) {
      old.source += ` ${sentence.trim()}`;
      if (hours !== null) old.hours = (old.hours ?? 0) + hours;
    } else {
      const { title, solution, humanCheck, automation, effort } = rule;
      found.set(title, { title, solution, humanCheck, automation, effort, hours, source: sentence.trim() });
    }
  }
  return rank([...found.values()]);
}
