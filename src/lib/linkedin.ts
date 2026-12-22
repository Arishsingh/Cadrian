/** An exact LinkedIn page. "person" is a profile that a company links to from its own website. */
export type LinkedInPage = { url: string; kind: "company" | "person" };

const NOT_THEIRS = /^(linkedin|wix-?com|wordpress|automattic|shopify|squarespace|godaddy|elementor|webflow|example|your-?company|company-?name|yourname|username|share.*)$/i;
/** Words shared by many businesses. Matching on these alone would prove nothing. */
const COMMON = /hotels?|hostels?|dental|dentist|clinics?|hospitals?|school|college|restaurants?|insurance|limited|private|company|group|india|london|mumbai|bangalore|bengaluru/g;

const letters = (text: string) => text.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "");
const telling = (text: string) => text.normalize("NFD").toLowerCase().replace(COMMON, " ").replace(/[^a-z0-9]+/g, "");

/** Cleans one address to the exact page, or returns null when it isn't a LinkedIn page. */
export function linkedInPage(address: string): LinkedInPage | null {
  const match = address.match(/^(?:https?:)?\/?\/?(?:[a-z]{2,3}\.)?linkedin\.com\/(company|school|in)\/([\p{L}\p{N}%_.-]+)/iu);
  if (!match || match[2].includes(".") || NOT_THEIRS.test(match[2]) || /%(?![\da-f]{2})/i.test(match[2])) return null;
  const type = match[1].toLowerCase();
  return { url: `https://www.linkedin.com/${type}/${match[2]}/`, kind: type === "in" ? "person" : "company" };
}

/** Open data gives one page per brand, sometimes for another country: "pizzahutfr" is Pizza Hut France. */
export function brandPage(slug: string | undefined, brand: string | undefined) {
  if (!slug || !brand) return undefined;
  const extra = letters(slug).startsWith(letters(brand)) ? letters(slug).slice(letters(brand).length) : "";
  return extra.length === 2 && extra !== "in" ? undefined : (linkedInPage(`linkedin.com/company/${slug}`) ?? undefined);
}

/** Every LinkedIn page that a web page links to. */
export function findLinkedIn(page: string): LinkedInPage[] {
  const links = page.replaceAll("\\/", "/").match(/https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/(?:company|school|in)\/[^"'\s<>\\)]+/gi) ?? [];
  return [...new Map(links.flatMap((l) => linkedInPage(l) ?? []).map((p) => [p.url.toLowerCase(), p])).values()];
}

/** True when a page's address shares at least four letters in a row with the company's name or website. */
function belongsTo(page: LinkedInPage, name: string, website: string) {
  const slug = telling(page.url.split("/")[4].replace(/%[\da-f]{2}|-/gi, " "));
  const own = [telling(name), telling(new URL(website).hostname.replace(/^www\./, "").replace(/\.[^.]+$/, ""))];
  if (own.some((o) => o.length > 1 && o === slug)) return true;
  for (let i = 0; i + 4 <= slug.length; i++) if (own.some((o) => o.includes(slug.slice(i, i + 4)))) return true;
  return false;
}

/** Picks the company's own page. A web designer's page, often linked at the bottom of a site, is not accepted. */
export function pickPage(pages: LinkedInPage[], name: string, website: string): LinkedInPage | undefined {
  const own = pages.find((p) => p.kind === "company" && belongsTo(p, name, website));
  if (own) return own;
  const people = pages.filter((p) => p.kind === "person");
  // One profile on a small business's site is normally the person who runs it. Several could be anyone.
  return people.length === 1 && !pages.some((p) => p.kind === "company") ? people[0] : undefined;
}

/** A founder's profile, when the company's site links to a person with the same first and last name. */
export function founderPage(pages: LinkedInPage[], founder: string) {
  const parts = founder.split(/\s+/).map(letters).filter((w) => w.length > 1);
  if (parts.length < 2) return undefined;
  return pages.find((p) => p.kind === "person" && [parts[0], parts[parts.length - 1]].every((w) => letters(p.url.split("/")[4]).includes(w)))?.url;
}
