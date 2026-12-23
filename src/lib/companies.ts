import { analyse } from "./analyse";
import type { LinkedInPage } from "./linkedin";

export type Company = {
  id: string;
  name: string;
  kind: Kind;
  /** What the map says it is, for example "dentist". */
  type: string;
  address: string;
  phone?: string;
  website?: string;
  hours?: string;
  about?: string;
  mapUrl: string;
  /** The location search that found it. */
  place: string;
  founders?: Founder[];
  linkedin?: LinkedInPage;
  employees?: number;
  /** Set when the founder and description are for the wider brand, not this branch. */
  brand?: boolean;
};

export type Founder = { name: string; linkedin?: string };

export type SearchResult = {
  key: string;
  place: string;
  /** The place, plus the business type when one was asked for. */
  label: string;
  companies: Company[];
  /** How many companies were left out because a detail was missing. */
  hidden?: number;
  /** Which details were collected. Searches saved with an older number are done again. */
  version?: number;
  /** A source didn't answer fully, so the next search tries again. */
  partial?: boolean;
};

/** Some addresses in the map data are broken, such as "https://http//www.example.com". */
const realSite = (url?: string) => Boolean(url && new URL(url).hostname.includes("."));

export const DETAILS_VERSION = 4;

/** Exact LinkedIn pages only: the founders' own profiles, or else the company's page. */
export function linkedInLinks(c: Company) {
  const founders = (c.founders ?? []).flatMap((f) => (f.linkedin ? [{ label: f.name, url: f.linkedin }] : []));
  if (founders.length > 0) return founders;
  return c.linkedin ? [{ label: c.linkedin.kind === "company" ? "Company page" : "Profile on their site", url: c.linkedin.url }] : [];
}

/** Keeps only companies with a website, a real description and an exact LinkedIn page. */
export function onlyComplete(result: SearchResult): SearchResult {
  const companies = result.companies.filter((c) => realSite(c.website) && c.about && linkedInLinks(c).length > 0);
  return { ...result, companies, hidden: (result.hidden ?? 0) + result.companies.length - companies.length };
}

/** Typical tasks are common for the kind of business. They are not facts about one company. */
export const KINDS = {
  health: { label: "Health", does: "Treats patients and manages appointments.", tasks: ["Answering phone calls to book appointments.", "Sending appointment reminders.", "Typing patient forms into the computer."] },
  hotel: { label: "Hotels", does: "Rents rooms and looks after guests.", tasks: ["Answering booking calls.", "Replying to guest emails.", "Checking supplier invoices."] },
  food: { label: "Food and drink", does: "Serves food and drink to customers.", tasks: ["Taking phone calls for table bookings.", "Checking supplier invoices.", "Making a weekly sales report."] },
  legal: { label: "Legal", does: "Gives legal advice and prepares documents.", tasks: ["Reading contracts.", "Sending client follow-ups.", "Typing new client forms into the system."] },
  property: { label: "Property", does: "Helps people buy, sell or rent property.", tasks: ["Scheduling property viewings.", "Answering buyer emails.", "Sending follow-ups after viewings."] },
  finance: { label: "Finance", does: "Handles money, accounts or insurance for clients.", tasks: ["Checking client receipts.", "Making monthly reports.", "Typing paperwork into the system."] },
  education: { label: "Education", does: "Teaches students and handles admissions.", tasks: ["Answering emails from parents.", "Sending fee reminders.", "Typing admission forms into the system."] },
  shop: { label: "Shops", does: "Sells products to customers.", tasks: ["Answering customer emails.", "Checking supplier invoices.", "Making a weekly sales report."] },
  software: { label: "Software and IT", does: "Makes software or runs IT services for other businesses.", tasks: ["Sorting customer support tickets and escalations.", "Typing new customer onboarding forms into the system.", "Sending renewal reminders and follow-ups.", "Making a weekly sales report."] },
  office: { label: "Other companies", does: "Provides services from an office.", tasks: ["Sorting the email inbox.", "Checking invoices.", "Making a weekly report."] },
} as const;
export type Kind = keyof typeof KINDS;

export const whatTheyDo = (c: Company) => c.about ?? KINDS[c.kind].does;

export const googleMapsUrl = (c: Company) =>
  `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: `${c.name}, ${c.address || c.place}` })}`;

/** Every company once, newest search first. */
export const allCompanies = (results: SearchResult[]) =>
  [...new Map(results.flatMap((r) => r.companies).reverse().map((c) => [c.id, c])).values()].reverse();

export const ideasFor = (kind: Kind) => analyse(KINDS[kind].tasks.join("\n"));

export function countByKind(companies: Company[]) {
  const counts = new Map<Kind, number>();
  for (const c of companies) counts.set(c.kind, (counts.get(c.kind) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}

export function kindOf(category: string, type: string): Kind | null {
  if (category === "healthcare" || /^(clinic|dentist|doctors|hospital|veterinary)$/.test(type)) return "health";
  if (/^(hotel|guest_house|hostel|motel)$/.test(type)) return "hotel";
  if (/^(restaurant|cafe|fast_food|bar|pub)$/.test(type)) return "food";
  if (/^(lawyer|notary)$/.test(type)) return "legal";
  if (type === "estate_agent") return "property";
  if (/^(accountant|insurance|financial|financial_advisor|tax_advisor|bank)$/.test(type)) return "finance";
  if (/^(school|college|university|kindergarten|language_school|educational_institution)$/.test(type)) return "education";
  if (category === "shop" || type === "pharmacy") return "shop";
  if (category === "office" || category === "craft") return "office";
  return null;
}
