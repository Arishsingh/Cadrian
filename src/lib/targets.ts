import type { Company } from "./companies";
import data from "./targets.json";

/** The kinds of business Cadrian names as customers on its own website: financial services, mortgage technology and business software. */
export const INDUSTRIES = {
  finance: "Financial services",
  insurance: "Insurance",
  fintech: "Financial technology",
  software: "Software and IT",
} as const;
export type Industry = keyof typeof INDUSTRIES;

export type Target = Company & { industry: Industry; country: string; employees: number };

type Row = { id: string; name: string; industry: string; about: string; website: string; linkedin: string; employees: number; country: string; city: string; founders?: { name: string; linkedin?: string }[] };

/** Real companies with 200 to 10,000 people, from Wikidata and the companies' own websites. Collected on 22 December 2026. */
export const TARGETS: Target[] = (data as Row[]).map((r) => {
  const industry = r.industry as Industry;
  return {
    id: r.id,
    name: r.name,
    kind: industry === "software" ? "software" : "finance",
    type: INDUSTRIES[industry],
    industry,
    about: r.about,
    website: r.website,
    linkedin: { url: r.linkedin, kind: "company" },
    founders: r.founders,
    employees: r.employees,
    country: r.country,
    address: [r.city, r.country].filter(Boolean).join(", "),
    place: r.country,
    mapUrl: "",
  };
});
