import type { Opportunity } from "./analyse";
import type { Company, SearchResult } from "./companies";

export type ChatMessage = { from: "you" | "bot"; text: string; result?: SearchResult };
export type Step = { title: string; detail: string };
/** One part of the business: how the work usually happens today, and how AI could help. */
export type Area = { name: string; today: string; withAI: string };
/** A short message to send to the company. */
export type Pitch = { subject: string; body: string };
/** What the company does, in simple words. */
export type Overview = { summary: string; customers: string };
export type PlanCompany = Pick<Company, "id" | "name" | "kind" | "type" | "about" | "place" | "website" | "employees"> & { linkedin?: string };
/** What could be built for one company, and how AI could fit in. Plans before version 4 miss some of these parts. */
export type ChatWork = { items: Opportunity[]; ai: boolean; planFor: string; version?: number; company?: PlanCompany; steps?: Step[]; overview?: Overview; areas?: Area[]; pitch?: Pitch };
/** One chat with everything made in it: the messages, the companies found and the plan. */
export type ChatData = ChatWork & { messages: ChatMessage[] };
/** A plan opens on its own page, a chat opens in Workspace. */
export type ChatSummary = { id: string; title: string; plan?: boolean; /** The chat found companies. */ found?: boolean };

/** A chat keeps its title until a clearer one comes along: 0 small talk, 1 a question, 2 a place or a plan. */
export type ChatTitle = { text: string; level: 0 | 1 | 2 };

export const EMPTY_CHAT: ChatData = { messages: [], items: [], ai: false, planFor: "" };

const count = (n: number) => `${n} ${n === 1 ? "company" : "companies"}`;

export function foundText({ companies, place, hidden = 0 }: SearchResult) {
  if (companies.length === 0 && hidden === 0) return `I found ${place}, but no matching companies are listed there. Try a nearby area.`;
  if (companies.length === 0) return `I found ${count(hidden)} in ${place}, but none with a website, a description and a LinkedIn page. Try another area or business type.`;
  const left = hidden > 0 ? ` I left out ${hidden} with missing details.` : "";
  return `I found ${count(companies.length)} in ${place} with a website, a description and a LinkedIn page.${left} The Excel sheet and PDF are ready. Do you want to see them?`;
}
