import "server-only";
import { Resolver } from "node:dns/promises";
import type { IncomingHttpHeaders } from "node:http";
import type { Company } from "./companies";
import { getCollections } from "./db";
import type { Signals } from "./readiness";
import { pageWords, readPage } from "./siteAbout";

const AT_ONCE = 50;
const ALL_MS = 22_000;

type Rules = [name: string, rule: RegExp][];
// Each tool asks its customers to add a public record to their domain. These are the starts of those records.
const AI: Rules = [["OpenAI", /^openai-/], ["Anthropic (Claude)", /^anthropic-/], ["Cursor", /^cursor-/], ["Mistral", /^mistral-/], ["Perplexity", /^perplexity-/], ["ElevenLabs", /^elevenlabs/], ["Lovable", /^lovable/]];
const DEV: Rules = [["Docker", /^docker-/], ["Postman", /^postman/], ["MongoDB", /^mongodb-/], ["JetBrains", /^jetbrains-/], ["Dynatrace", /^dynatrace/], ["Datadog", /^datadog/], ["GitHub", /^_?github/], ["GitLab", /gitlab/], ["Twilio", /^twilio/], ["Stripe", /^stripe-/]];
const SAFE: Rules = [["Jamf", /^jamf/], ["Wiz", /^wiz-/], ["1Password", /^1password/], ["KnowBe4", /^knowbe4/], ["Palo Alto Networks", /^paloalto/], ["Cisco", /^cisco-/], ["Duo", /^duo_/], ["Sophos", /^sophos/], ["HackerOne", /^h1-/], ["OneTrust", /^onetrust/], ["Cloudflare login", /^cloudflare_dashboard/]];
const WORK: Rules = [["Atlassian", /^atlassian-/], ["DocuSign", /^docusign/], ["Miro", /^miro/], ["Adobe", /^adobe-/], ["Slack", /^slack-/], ["Figma", /^figma/], ["Notion", /^notion/], ["Smartsheet", /^smartsheet/], ["Zapier", /^zapier/], ["Canva", /^canva/], ["Dynamics 365", /^d365/], ["SAP SuccessFactors", /^successfactors/], ["Segment", /^segment/], ["Mixpanel", /^mixpanel/], ["HubSpot", /^hubspot/], ["Klaviyo", /^klaviyo/], ["Zoho", /^zoho/], ["Linear", /^linear-/], ["Dropbox", /^dropbox/], ["TeamViewer", /^teamviewer/], ["Wrike", /^wrike/], ["Brevo", /^brevo/], ["Salesforce", /salesforce|pardot/]];
const CLOUD: Rules = [["Cloudflare", /cloudflare/], ["Amazon Web Services", /awsdns|cloudfront|amazonaws|awsglobal|elb\./], ["Microsoft Azure", /azure|trafficmanager/], ["Google Cloud", /googledomains|google\.com|ghs\./], ["Akamai", /akam|edgekey|edgesuite/], ["Fastly", /fastly/], ["Vercel", /vercel/], ["Netlify", /netlify|nsone/]];

const pick = (rules: Rules, keys: string[]) => rules.filter(([, rule]) => keys.some((k) => rule.test(k))).map(([name]) => name);

const countAI = (text: string) =>
  (text.match(/\b(?:AI|GenAI|KI)\b/g)?.length ?? 0) +
  (text.match(/\b(?:artificial intelligence|machine learning|generative|agentic|LLMs?|copilot|künstliche[rn]? intelligenz|intelligence artificielle|inteligencia artificial)\b/gi)?.length ?? 0);

/** On these sites the page belongs to a company, but the domain and its records belong to somebody else. */
const SHARED = /(^|\.)(facebook|instagram|linkedin|twitter|x|youtube|linktr|wixsite|wordpress|blogspot|weebly|zomato|swiggy|tripadvisor|booking|justdial|indiamart|google|goo|github|business)\.(com|ee|in|site|gl|io)$/;

/** "www.shop.example.co.in" gives "example.co.in", where a company keeps its records. */
export function ownDomain(website: string) {
  const host = new URL(website).hostname.toLowerCase();
  if (SHARED.test(host)) return "";
  const parts = host.split(".");
  const twoPartEnding = parts.length > 2 && parts.at(-1)!.length === 2 && /^(co|com|org|net|gov|ac|edu|gen|firm|ind)$/.test(parts.at(-2)!);
  return parts.slice(twoPartEnding ? -3 : -2).join(".");
}

const NOTHING: Signals = { read: false, aiTools: [], mentions: 0, aiPage: false, cloud: [], mail: "", work: [], dev: [], safety: [], api: false, hsts: false };

/** `sure` is false when the records couldn't be read, so the answer isn't saved. */
async function check(website: string, domain: string, stop: AbortSignal): Promise<{ signals: Signals; sure: boolean }> {
  const resolver = new Resolver({ timeout: 2500, tries: 2 });
  let sure = true;
  // "No such record" is an answer. Anything else means the question failed.
  const ask = <T>(question: Promise<T[]>) => question.catch((error: { code?: string }) => {
    if (error.code !== "ENODATA" && error.code !== "ENOTFOUND") sure = false;
    return [] as T[];
  });
  const site = (async () => {
    let headers: IncomingHttpHeaders = {};
    let address = website;
    const read = (url: string) => readPage(url, AbortSignal.any([stop, AbortSignal.timeout(9_000)]), 3, (h, from) => { headers = h; address = from; });
    try {
      const page = await read(website).catch(() => read(website)); // One retry: a busy moment is not a missing website.
      const first = headers, base = address;
      const words = pageWords(page);
      // Split first, so a broken page with an endless tag can't slow the server down.
      const links = page.split(/<a\s/i).slice(1, 3000).flatMap((part) => {
        const [, to, text] = part.slice(0, 1500).match(/^[^>]*?href=["']([^"'#]+)["'][^>]*>([^<]{0,200})/i) ?? [];
        if (!to) return [];
        try {
          const url = new URL(to, base);
          return /^https?:$/.test(url.protocol) ? [{ url, text }] : [];
        } catch {
          return [];
        }
      });
      const aiLink = links.find(({ url, text }) => url.hostname.endsWith(domain) && (countAI(text) > 0 || /[/-](ai|artificial-intelligence|machine-learning|genai|agentic)([/-]|$)/i.test(url.pathname)));
      const aiPage = aiLink ? countAI(pageWords(await read(aiLink.url.href).catch(() => ""))) >= 3 : false;
      const api = links.some(({ url, text }) => /\b(developers?|apis?|integrations?)\b/i.test(text) || /^(developers?|api|docs)\./i.test(url.hostname));
      return { read: words.split(/\s+/).length >= 60, mentions: countAI(words), aiPage, api, headers: first };
    } catch (error) {
      // A slow site may answer next time, so this is not saved.
      if (error instanceof Error && /abort|timeout/i.test(error.name)) sure = false;
      return null;
    }
  })();
  const [page, txt, mx, cname, ns] = await Promise.all([
    site, ask(resolver.resolveTxt(domain)), ask(resolver.resolveMx(domain)), ask(resolver.resolveCname(`www.${domain}`)), ask(resolver.resolveNs(domain)),
  ]);
  const records = txt.map((parts) => parts.join("").toLowerCase());
  const keys = records.filter((r) => !r.startsWith("v="));
  const h = page?.headers ?? {};
  const network = [...cname, ...ns, h.server, h.via, h["cf-ray"] && "cloudflare", h["x-amz-cf-id"] && "cloudfront", h["x-vercel-id"] && "vercel", h["x-azure-ref"] && "azure"].filter(Boolean).join(" ").toLowerCase();
  const mail = [...mx.map((m) => m.exchange), ...records.filter((r) => r.startsWith("v=spf"))].join(" ").toLowerCase();
  const read = page?.read ?? false;
  return {
    sure,
    signals: {
      read, aiTools: pick(AI, keys), mentions: read && page ? page.mentions : 0, aiPage: read && page ? page.aiPage : false,
      cloud: pick(CLOUD, [network]), mail: mail.includes("protection.outlook.com") ? "Microsoft 365" : /_spf\.google\.com|aspmx/.test(mail) ? "Google Workspace" : "",
      work: pick(WORK, keys), dev: pick(DEV, keys), safety: pick(SAFE, keys), api: read && page ? page.api : false, hsts: Boolean(h["strict-transport-security"]),
    },
  };
}

/** Public signs of AI and technology, by company id. Answers are kept for 30 days. Companies that didn't fit in the time are left out, so ask again for those. */
export async function readSignals(companies: Company[], savedOnly = false): Promise<Record<string, Signals>> {
  const domains = new Map<string, string>();
  const domainOf = new Map<string, string>();
  for (const { id, website } of companies) {
    if (!website) continue;
    try {
      const domain = ownDomain(website);
      domainOf.set(id, domain);
      if (domain && !domains.has(domain)) domains.set(domain, website);
    } catch {} // Not a real address.
  }
  const { signals } = await getCollections();
  const known = new Map((await signals.find({ domain: { $in: [...domains.keys()] } }).toArray()).map((s) => [s.domain, s.signals]));
  const waiting = savedOnly ? [] : [...domains].filter(([domain]) => !known.has(domain));
  const stop = AbortSignal.timeout(ALL_MS);
  const late = new Promise<null>((resolve) => stop.addEventListener("abort", () => resolve(null), { once: true }));
  const fresh: { domain: string; signals: Signals }[] = [];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let next = waiting.shift(); next && !stop.aborted; next = waiting.shift()) {
      const [domain, website] = next;
      const answer = await Promise.race([check(website, domain, stop), late]);
      if (!answer || stop.aborted) return;
      const { signals: found, sure } = answer;
      known.set(domain, found);
      if (sure) fresh.push({ domain, signals: found });
    }
  }));
  if (fresh.length > 0) {
    await signals.bulkWrite(fresh.map((f) => ({ updateOne: { filter: { domain: f.domain }, update: { $set: { signals: f.signals, savedAt: new Date() } }, upsert: true } })), { ordered: false })
      .catch((error) => console.error("Saving signals failed:", error instanceof Error ? error.name : "unknown error"));
  }
  return Object.fromEntries(companies.flatMap((c) => {
    const domain = domainOf.get(c.id);
    const found = domain ? known.get(domain) : NOTHING; // Without its own domain there is nothing to check.
    return found ? [[c.id, found]] : [];
  }));
}
