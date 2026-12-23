import "server-only";
import { lookup, Resolver } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { linkedInLinks, type Company } from "./companies";
import { findLinkedIn, founderPage, pickPage, type LinkedInPage } from "./linkedin";

const PAGE_LIMIT = 1_500_000; // Characters.
const ONE_SITE_MS = 12_000;
const ALL_SITES_MS = 26_000;
const AT_ONCE = 70;

// Web addresses come from open map data that anyone can edit. These rules stop one from pointing
// this server at itself or at other machines on a private network.
const privateV4 = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3]] as const)
  privateV4.addSubnet(net, bits, "ipv4");

/** Only IPv4 is used, so there is one list of private addresses to get right. */
export const isPublic = (address: string) => isIP(address) === 4 && !privateV4.check(address, "ipv4");

const resolver = new Resolver({ timeout: 2500, tries: 2 });
/** The computer's own lookup handles only four names at a time, which is too slow for a long list. It is used only when the direct question fails. */
const findAddresses = (hostname: string) =>
  resolver.resolve4(hostname).catch(async () => (await lookup(hostname, { family: 4, all: true })).map((a) => a.address));

/** Checked at the moment of connecting, so an address can't change after the check. */
const publicOnly: LookupFunction = (hostname, options, done) =>
  findAddresses(hostname).then(
    (found) => {
      const safe = found.filter(isPublic).map((address) => ({ address, family: 4 }));
      if (safe.length === 0) return done(new Error("Not a public address"), "", 4);
      if (options.all) done(null, safe);
      else done(null, safe[0].address, 4);
    },
    (error) => done(error, "", 4),
  );

export function readPage(address: string, signal: AbortSignal, redirects = 3, onAnswer?: (headers: http.IncomingHttpHeaders, address: string) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    // Some connections close without an error, so the time limit also ends the wait by itself.
    if (signal.aborted) return reject(signal.reason);
    let page = "";
    signal.addEventListener("abort", () => (page ? resolve(page) : reject(signal.reason)), { once: true });
    const url = new URL(address);
    // A typed IP address would skip the check above, so names only.
    if (!/^https?:$/.test(url.protocol) || url.port || url.username || isIP(url.hostname) || url.hostname.startsWith("[")) return reject(new Error("Address not allowed"));
    const request = (url.protocol === "https:" ? https : http).get(url, {
      signal, lookup: publicOnly, agent: false,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; local-business-finder/0.1)", Accept: "text/html", "Accept-Encoding": "identity", "Accept-Language": "en" },
    }, (response) => {
      const { statusCode = 0, headers } = response;
      // Listening from the start matters: an error nobody listens to would stop the whole server, not only this page.
      // A slow page is still useful as far as it got.
      response.on("error", (error) => (page ? resolve(page) : reject(error)));
      if (statusCode >= 300 && statusCode < 400 && headers.location && redirects > 0) {
        response.destroy();
        const next = URL.canParse(headers.location, url.href) ? new URL(headers.location, url).href : "";
        return next ? resolve(readPage(next, signal, redirects - 1, onAnswer)) : reject(new Error("Broken redirect"));
      }
      if (statusCode !== 200 || !/text\/html/i.test(headers["content-type"] ?? "")) {
        response.destroy();
        return reject(new Error("No page"));
      }
      onAnswer?.(headers, url.href);
      response.setEncoding("utf8");
      response.on("data", (part: string) => {
        page += part;
        if (page.length > PAGE_LIMIT) {
          resolve(page);
          response.destroy();
        }
      });
      response.on("end", () => resolve(page));
      response.on("close", () => (page ? resolve(page) : reject(new Error("Closed early"))));
    });
    request.on("error", reject);
  });
}

const NAMED: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", hellip: "…", eacute: "é", pound: "£" };
function decode(text: string) {
  return text.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|\w+);/gi, (whole, code: string) => {
    if (code[0] !== "#") return NAMED[code.toLowerCase()] ?? whole;
    const number = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return number > 31 && number <= 0x10ffff ? String.fromCodePoint(number) : " ";
  });
}

const FILLER = /just another wordpress|lorem ipsum|coming soon|under construction|domain (is|name|may)|for sale|buy this|default (page|description)|website builder|javascript|cookies|access denied|captcha|page not found/i;

/** The description a page gives about itself for search engines, cut to one or two sentences. */
export function readAbout(page: string): string | undefined {
  for (const [tag] of page.matchAll(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    if (!/\b(?:name|property)\s*=\s*["']?(?:og:)?description\b/i.test(tag)) continue;
    const content = tag.match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    // Decoded twice, because many sites encode their text twice.
    const text = decode(decode(content?.[1] ?? content?.[2] ?? "")).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    if (text.length < 25 || text.split(" ").length < 4 || text.includes("\ufffd") || FILLER.test(text)) continue;
    if (text.length <= 170) return text;
    const sentence = text.slice(0, 170).match(/^.{40,}[.!?](?=\s)/)?.[0];
    return sentence ?? `${text.slice(0, 160).replace(/[\s,;:–-]+\S*$/, "")}…`;
  }
  return undefined;
}

const SKIPPED = /^(script|style|noscript|svg|nav|header|footer|form|template)$/;

/** Removes tags, and whole parts such as scripts and menus. It goes through the page once, so a huge or broken page can't slow the server down. */
function withoutTags(page: string) {
  const small = page.toLowerCase();
  let text = "";
  for (let at = 0; at < page.length && text.length < 60_000; ) {
    const tag = page.indexOf("<", at);
    if (tag === -1) return text + page.slice(at);
    text += page.slice(at, tag);
    const name = small.startsWith("!--", tag + 1) ? "!--" : (small.slice(tag + 1, tag + 12).match(/^[a-z]+/)?.[0] ?? "");
    const end = name === "!--" ? "-->" : SKIPPED.test(name) ? `</${name}` : ">";
    const close = small.indexOf(end, tag + 1);
    if (close === -1) {
      if (end === ">" || end === "-->") return text;
      at = tag + name.length + 1; // A part that never ends. Only its name is skipped.
      continue;
    }
    at = end === ">" || end === "-->" ? close + end.length : Math.max(small.indexOf(">", close) + 1, close + end.length);
    text += "\n";
  }
  return text;
}

export const pageWords = (page: string) => decode(withoutTags(page)).replace(/\s+/g, " ");

/** The words a visitor sees on a company's home page, without menus. Empty when the site can't be read. */
export async function readWords(website: string, max: number): Promise<string> {
  try {
    const page = await readPage(website, AbortSignal.timeout(6_000));
    const words = decode(withoutTags(page));
    // Short scraps are buttons and labels.
    const lines = [...new Set(words.split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter((l) => l.split(" ").length >= 5 && !FILLER.test(l)))];
    return [readAbout(page), ...lines].filter(Boolean).join("\n").slice(0, max);
  } catch {
    return "";
  }
}

/** Reads each company's own website for a missing description and for its exact LinkedIn page. */
export async function readSites(companies: Company[]): Promise<Company[]> {
  // Companies that still miss something go first, in case there are too many to read in time.
  const missing = (c: Company) => !c.about || linkedInLinks(c).length === 0;
  const waiting = [...new Set([...companies.filter(missing), ...companies.filter((c) => !missing(c) && c.founders?.some((f) => !f.linkedin))].flatMap((c) => c.website ?? []))];
  const found = new Map<string, { about?: string; pages: LinkedInPage[] }>();
  const allDone = AbortSignal.timeout(ALL_SITES_MS);
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let site = waiting.shift(); site && !allDone.aborted; site = waiting.shift()) {
        try {
          const address = site;
          const read = () => readPage(address, AbortSignal.any([allDone, AbortSignal.timeout(ONE_SITE_MS)]));
          const page = await read().catch(read); // One retry: small sites often drop a connection.
          found.set(site, { about: readAbout(page), pages: findLinkedIn(page) });
        } catch {} // A site that is down or refuses is skipped.
      }
    }),
  );
  return companies.map((c) => {
    const site = c.website ? found.get(c.website) : undefined;
    if (!site || !c.website) return c;
    return {
      ...c,
      about: c.about ?? site.about,
      // The company's own link is newer than the one in open data.
      linkedin: pickPage(site.pages, c.name, c.website) ?? c.linkedin,
      founders: c.founders?.map((f) => ({ ...f, linkedin: f.linkedin ?? founderPage(site.pages, f.name) })),
    };
  });
}
