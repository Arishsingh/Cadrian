import "server-only";

import { after } from "next/server";
import { askAI } from "./ai";
import { getSessionUser } from "./auth";
import { foundText, type ChatMessage, type ChatSummary, type ChatTitle } from "./chatTypes";
import { isChatId, joinSameTitle, saveTurn } from "./chats";
import { DETAILS_VERSION, kindOf, onlyComplete, type Company, type Founder, type SearchResult } from "./companies";
import { fromHeadOffices } from "./headOffices";
import { readRequest, WORDS } from "./readRequest";
import { readSites } from "./siteAbout";
import { brandPage, linkedInPage } from "./linkedin";
import { KEY_VERSION, readSearch, rememberSearch, saveSearch } from "./savedSearches";

type FindResult = { ok: true; result: SearchResult } | { ok: true; reply: string; title?: ChatTitle } | { ok: false; message: string };
/** The chat is null when the answer could not be saved. */
export type ChatAnswer = { message: ChatMessage; chat: ChatSummary | null };

type Tags = Record<string, string>;
type Place = {
  place_id: number; osm_type: string; osm_id: number; name?: string; display_name: string; category: string; type: string;
  lat: string; lon: string; addresstype?: string; boundingbox: [string, string, string, string]; extratags?: Tags | null; address?: Tags; namedetails?: Tags | null;
};
/** Found carries the Wikidata id only while a search is running. */
type Found = Company & { wikidata?: string };
type Box = { south: number; north: number; west: number; east: number };

const HEADERS = { "User-Agent": "local-business-finder/0.1", "Accept-Language": "en" };
const DEFAULT_SEARCHES = ["clinic", "dentist", "hotel", "estate agent", "insurance", "restaurant", "supermarket", "school"];
const AREAS = new Set(["place", "boundary", "highway", "railway", "landuse", "natural", "leisure", "waterway"]);
const HALF_SIDE = 0.027; // Degrees of latitude: about 3 km from the centre.

// The free map service allows one request per second, so all requests share one queue.
let nextSlot = 0;
async function mapSearch(params: Record<string, string>): Promise<Place[]> {
  const now = Date.now();
  const startAt = Math.max(now, nextSlot);
  nextSlot = startAt + 1100;
  await new Promise((resolve) => setTimeout(resolve, startAt - now));
  const url = `https://nominatim.openstreetmap.org/search?${new URLSearchParams({ format: "jsonv2", ...params })}`;
  const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(9000) });
  if (!response.ok) throw new Error(`Map search returned ${response.status}`);
  return response.json();
}

function safeUrl(value?: string) {
  if (!value) return undefined;
  try {
    // Repairs a missing colon, as in "http//www.example.com".
    const fixed = value.trim().replace(/^(https?)\/\//i, "$1://");
    const url = new URL(/^[a-z]+:/i.test(fixed) ? fixed : `https://${fixed}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".") ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function toCompany(osmType: string, osmId: number, name: string | undefined, category: string, type: string, address: string, tags: Tags): Found | null {
  const kind = kindOf(category, type);
  if (!name || !kind) return null;
  const id = `${osmType}/${osmId}`;
  return {
    id, name, kind, address,
    type: type === "yes" ? category : type.replaceAll("_", " "),
    phone: tags.phone ?? tags["contact:phone"] ?? tags["contact:mobile"],
    website: safeUrl(tags.website ?? tags["contact:website"]),
    hours: tags.opening_hours,
    linkedin: linkedInPage(tags["contact:linkedin"] ?? tags.linkedin ?? "") ?? undefined,
    about: tags["description:en"] ?? tags.description ?? (tags.cuisine ? `Cuisine: ${tags.cuisine.replaceAll(";", ", ").replaceAll("_", " ")}` : undefined),
    mapUrl: `https://www.openstreetmap.org/${id}`,
    place: "",
    wikidata: tags.wikidata ?? tags["brand:wikidata"] ?? tags["operator:wikidata"],
    brand: !tags.wikidata,
  };
}

async function fromMapSearch(box: Box, searches: string[], inside: (p: Place) => boolean): Promise<{ list: Found[]; complete: boolean }> {
  const viewbox = `${box.west},${box.north},${box.east},${box.south}`;
  const results = await Promise.allSettled(
    searches.map(async (q) => {
      const places: Place[] = [];
      // One type alone can use more pages than eight types at once.
      const pages = searches.length === 1 ? 3 : 2;
      for (let page = 0; page < pages; page++) {
        const seen = places.map((p) => p.place_id).join(",");
        const ask = () => mapSearch({ q, viewbox, bounded: "1", limit: "40", extratags: "1", addressdetails: "1", ...(seen && { exclude_place_ids: seen }) });
        const more = await ask().catch(ask); // One retry each, or a whole business type would be missing.
        places.push(...more);
        if (more.length < 35) break; // The last page is rarely full.
      }
      return places;
    }),
  );
  if (results.every((r) => r.status === "rejected")) throw new Error("Map search failed");
  const list = results
    .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .filter(inside)
    .map((p) => {
      const a = p.address ?? {};
      const street = [a.house_number, a.road].filter(Boolean).join(" ");
      const address = [street, a.suburb ?? a.neighbourhood, a.city ?? a.town ?? a.village ?? a.county].filter(Boolean).join(", ");
      return toCompany(p.osm_type, p.osm_id, p.name, p.category, p.type, address, p.extratags ?? {});
    })
    .filter((c) => c !== null);
  return { list, complete: results.every((r) => r.status === "fulfilled") };
}

/** A fuller list from a second free server. It is often busy, so its result is a bonus. */
async function fromOverpass(box: Box): Promise<Found[]> {
  const b = `(${box.south},${box.west},${box.north},${box.east})`;
  const query = `[out:json][timeout:8];(nwr[name][office]${b};nwr[name][shop]${b};nwr[name][healthcare]${b};nwr[name][amenity~"^(clinic|dentist|doctors|hospital|pharmacy|bank|restaurant|cafe|school|college)$"]${b};nwr[name][tourism=hotel]${b};);out tags 400;`;
  try {
    const response = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST", headers: HEADERS, body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(9000),
    });
    if (!response.ok) return [];
    const data: { elements: { type: string; id: number; tags: Tags }[] } = await response.json();
    return data.elements
      .map(({ type, id, tags }) => {
        const category = ["office", "healthcare", "amenity", "tourism", "shop"].find((key) => tags[key]) ?? "";
        const address = [tags["addr:housenumber"], tags["addr:street"], tags["addr:suburb"]].filter(Boolean).join(" ");
        return toCompany(type, id, tags.name, category, tags[category] ?? "", address, tags);
      })
      .filter((c) => c !== null);
  } catch {
    return [];
  }
}

type Entity = {
  labels?: { en?: { value: string } };
  descriptions?: { en?: { value: string } };
  claims?: Record<string, { mainsnak: { datavalue?: { value: unknown } } }[]>;
};

/** Reads Wikidata entries, 20 at a time because they are large. A failed batch is skipped. */
async function readEntities(ids: string[], props: string) {
  const batches = Array.from({ length: Math.ceil(ids.length / 20) }, (_, i) => ids.slice(i * 20, i * 20 + 20));
  const answers = await Promise.all(
    batches.map(async (batch): Promise<Record<string, Entity>> => {
      const params = new URLSearchParams({ action: "wbgetentities", ids: batch.join("|"), props, languages: "en", format: "json" });
      try {
        const response = await fetch(`https://www.wikidata.org/w/api.php?${params}`, { headers: HEADERS, signal: AbortSignal.timeout(8000) });
        return response.ok ? ((await response.json()).entities ?? {}) : {};
      } catch {
        return {};
      }
    }),
  );
  return new Map(answers.flatMap((a) => Object.entries(a)));
}

const values = (entity: Entity | undefined, property: string) => (entity?.claims?.[property] ?? []).map((c) => c.mainsnak.datavalue?.value);
const texts = (entity: Entity | undefined, property: string) => values(entity, property).filter((v) => typeof v === "string");
const links = (entity: Entity | undefined, property: string) =>
  values(entity, property).flatMap((v) => (v && typeof v === "object" && "id" in v ? [String(v.id)] : []));

/** Adds living founders, descriptions and websites from Wikidata. Mostly known for larger brands. */
async function addFacts(companies: Found[]): Promise<Company[]> {
  const ids = [...new Set(companies.flatMap((c) => (c.wikidata && /^Q\d+$/.test(c.wikidata) ? [c.wikidata] : [])))].slice(0, 200);
  const entries = await readEntities(ids, "labels|descriptions|claims");
  // Property numbers: P112 founded by, P31 kind of thing, P570 date of death, P6634 LinkedIn, P856 website, P4264 LinkedIn company page.
  const people = await readEntities([...new Set([...entries.values()].flatMap((e) => links(e, "P112")))].slice(0, 200), "labels|claims");

  return companies.map(({ wikidata, brand, ...company }) => {
    const entry = wikidata ? entries.get(wikidata) : undefined;
    if (!entry) return company;
    const founders = links(entry, "P112").flatMap((id): Founder[] => {
      const person = people.get(id);
      const name = person?.labels?.en?.value;
      if (!name || !links(person, "P31").includes("Q5") || person?.claims?.P570) return [];
      const [profile] = texts(person, "P6634");
      return [{ name, linkedin: profile ? `https://www.linkedin.com/in/${encodeURIComponent(profile)}/` : undefined }];
    });
    const about = entry.descriptions?.en?.value;
    return {
      ...company,
      about: company.about ?? (about && about[0].toUpperCase() + about.slice(1)),
      website: company.website ?? safeUrl(texts(entry, "P856")[0]),
      founders: founders.length ? founders : undefined,
      linkedin: company.linkedin ?? brandPage(texts(entry, "P4264")[0], entry.labels?.en?.value),
      brand,
    };
  });
}

const GREETING = /^(h+i+|h+e+l+o+|h+e+y+|yo|hiya|namaste|good (morning|afternoon|evening))( (there|everyone|team|cadrian|bot))?[\s!.,?]*$/i;
const GREETING_REPLY = "Hello! I can find companies for you. Which state or locality should I search?";

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** The map also returns near misses, such as Dello for "hello". This checks that the names really match. */
function sameName(asked: string, names: string[]) {
  const wanted = plain(asked.split(",")[0]);
  return names.map(plain).some((name) => name.length > 2 && wanted.length > 1 && (` ${name} `.includes(` ${wanted} `) || ` ${wanted} `.includes(` ${name} `)));
}

const TYPES = WORDS.map(([, phrase]) => phrase);
const REQUEST_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["intent", "place", "types", "reply", "title"],
  properties: {
    intent: { type: "string", enum: ["search", "answer"] },
    place: { type: "string" },
    types: { type: "array", items: { type: "string", enum: TYPES } },
    reply: { type: "string" },
    title: { type: "string" },
  },
};
const REQUEST_INSTRUCTIONS = `You read messages for a dashboard that finds companies on a map.
What the dashboard does: Workspace finds companies in a state or locality. Companies shows them in a table with Excel and PDF downloads. Opportunities lists the companies found in one chat, and Plan shows what to build for one. Insights is a graph of the same companies by public signs of AI and technology.
- Greetings, thanks, small talk and random letters are not places, even if a place has a similar name. Use intent "answer": respond to what the person said first, then ask which place to search.
- If the message clearly names a place, use intent "search". place: the place with its city or country when given, spelling corrected, in the form "Bandra, Mumbai". types: only business types the person asked for, else an empty list. reply: an empty string.
- Otherwise use intent "answer", an empty place and an empty list. reply: at most 2 short sentences in simple English. Help with using the dashboard, or ask which place to search.
- title: for intent "answer", a 2 to 5 word title in simple English for what the person is asking about, such as "How the Excel download works". Describe the topic, don't copy the message. Use an empty string for greetings, thanks, small talk, random letters and intent "search".
Never name or list companies, people, phone numbers or facts about companies in reply. You don't have that data.`;

async function understand(text: string) {
  const answer = (await askAI("request", REQUEST_INSTRUCTIONS, text, REQUEST_SCHEMA)) as { intent?: unknown; place?: unknown; types?: unknown; reply?: unknown; title?: unknown } | null;
  if (answer?.intent === "search" && typeof answer.place === "string" && answer.place.trim()) {
    const types = Array.isArray(answer.types) ? TYPES.filter((t) => (answer.types as unknown[]).includes(t)) : [];
    return { place: answer.place.trim().slice(0, 120), searches: types };
  }
  if (answer?.intent === "answer" && typeof answer.reply === "string" && answer.reply.trim()) {
    const title: ChatTitle | undefined = typeof answer.title === "string" && answer.title.trim() ? { text: answer.title.replace(/[."\s]+$/, ""), level: 1 } : undefined;
    return { reply: answer.reply.trim().slice(0, 500), title };
  }
  return null;
}

/** "Hotels in Shoreditch" or "Companies in Mumbai". The business types are the middle part of the key made below. */
function placeTitle({ key, place }: SearchResult): ChatTitle {
  const types = key.split("|")[1].split("+").filter(Boolean).map((t) => (/^(insurance|software company)$/.test(t) ? `${t.split(" ")[0]} companies` : t.endsWith("y") ? `${t.slice(0, -1)}ies` : `${t}s`));
  const what = types.length === 0 || types.length > 2 ? "companies" : types.join(" and ");
  return { text: `${what[0].toUpperCase()}${what.slice(1)} in ${place.split(",")[0]}`, level: 2 };
}

const keyFor = (place: string, searches: string[]) => `${KEY_VERSION}|${searches.join("+")}|${place.toLowerCase().replace(/\s+/g, " ")}`;

/** Answers one chat message and saves both in the person's chat. */
export async function findCompanies(input: unknown, chatId: unknown): Promise<ChatAnswer> {
  const say = (text: string): ChatAnswer => ({ message: { from: "bot", text }, chat: null });
  if (typeof input !== "string" || !input.trim() || input.length > 200 || !isChatId(chatId)) return say("Type a place, such as Koramangala, Bangalore.");
  const user = await getSessionUser();
  if (!user) return say("Your login has ended. Sign in again.");
  const found = await search(input);
  const message: ChatMessage =
    "result" in found
      ? { from: "bot", text: foundText(found.result), result: found.result.companies.length > 0 ? found.result : undefined }
      : { from: "bot", text: found.ok ? found.reply : found.message };
  const title: ChatTitle =
    "result" in found ? placeTitle(found.result) : (("reply" in found && found.title) || { text: "Quick chat", level: 0 });
  const [chat] = await Promise.all([
    saveTurn(user.email, chatId, input.trim(), message, title),
    message.result && rememberSearch(user.email, message.result.key),
  ]);
  if (chat) after(() => joinSameTitle(user.email, chat)); // The answer does not wait for this.
  return { message, chat };
}

async function search(input: string): Promise<FindResult> {
  try {
    if (GREETING.test(input.trim())) return { ok: true, reply: GREETING_REPLY, title: { text: "Greeting", level: 0 } };
    const simple = readRequest(input);
    // A repeated search is answered from the database, without using the AI.
    const repeated = await readSearch(keyFor(simple.place, simple.searches));
    const known = repeated && sameName(simple.place, [repeated.place.split(",")[0]]) ? repeated : null;
    // A clear request doesn't need the AI, so it also works when the AI has reached its daily limit.
    const request = known || simple.sure ? simple : ((await understand(input.trim())) ?? simple);
    if ("reply" in request && request.reply) return { ok: true, reply: request.reply, title: request.title };
    const { place, searches } = "place" in request ? request : simple;
    if (!place) return { ok: true, reply: "Which state, city or area should I search? For example, type “companies in Mumbai”." };

    const key = keyFor(place, searches);
    const old = known ?? (await readSearch(key));
    if (old?.version === DETAILS_VERSION && !old.partial) return { ok: true, result: onlyComplete(old) };

    const findPlace = () => mapSearch({ q: place, limit: "1", addressdetails: "1", namedetails: "1", extratags: "1" });
    const [found] = await findPlace().catch(findPlace); // One retry: the free service is sometimes slow.
    if (!found) return { ok: true, reply: `I couldn't find a place called “${place.slice(0, 60)}”. Type a state, city or area, such as “companies in Mumbai”.` };

    // A single shop or office can share a name with an ordinary word, so only areas, streets and stations count.
    if (!AREAS.has(found.category)) return { ok: true, reply: `I couldn't find a place called “${place}”. Which state or locality should I search?` };
    if (!sameName(place, [found.display_name.split(",")[0], ...Object.values(found.namedetails ?? {})])) {
      const parts = found.display_name.split(", ");
      const closest = [...new Set([parts[0], parts[parts.length - 1]])].join(", ");
      return { ok: true, reply: `I'm not sure “${place}” is a place. The closest match is ${closest}. If you meant that, type “${closest}”. If not, type the place with its city.` };
    }

    const lat = Number(found.lat);
    const lon = Number(found.lon);
    const halfWidth = HALF_SIDE / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
    const [south, north, west, east] = found.boundingbox.map(Number);
    const box = {
      // A small match, such as a station named after its area, is widened to about 1.5 km each way.
      south: Math.min(south, lat - HALF_SIDE / 2), north: Math.max(north, lat + HALF_SIDE / 2),
      west: Math.min(west, lon - halfWidth / 2), east: Math.max(east, lon + halfWidth / 2),
    };
    const large = north - south > HALF_SIDE * 4 || east - west > halfWidth * 4;
    // A state's box also covers parts of its neighbours, so check the state's name too.
    const state = found.addresstype === "state" ? found.address?.state : undefined;
    const inside = (p: Place) => !state || p.address?.state === state;

    // The most complete shops and branches come first.
    const detail = (c: Company) => (c.founders ? 2 : 0) + Number(Boolean(c.phone)) + Number(Boolean(c.website));
    const a = found.address ?? {};
    const names = [found.name || found.display_name.split(", ")[0], a.city ?? a.town ?? a.village ?? a.county ?? a.state, a.country];
    const placeName = [...new Set(names.filter(Boolean))].join(", ");
    const wanted = WORDS.filter(([, phrase]) => searches.includes(phrase)).map(([word]) => word);
    // Shops and branches come from the map. Companies with their head office here come from Wikidata, for the whole city or state.
    const [local, offices] = await Promise.all([
      Promise.all([
        fromMapSearch(box, searches.length ? searches : DEFAULT_SEARCHES, inside).catch(() => ({ list: [], complete: false })),
        searches.length || large ? [] : fromOverpass(box),
      ]).then(async ([main, extra]) => ({
        list: await readSites(await addFacts([...new Map([...extra, ...main.list].map((c) => [c.id, c])).values()])),
        complete: main.complete,
      })),
      fromHeadOffices(found.extratags?.wikidata ?? "", placeName, wanted).then(async (o) => ({ ...o, list: await readSites(o.list) })),
    ]);
    if (local.list.length + offices.list.length === 0 && !(local.complete && offices.complete)) throw new Error("No source answered");
    const companies = [
      ...offices.list,
      ...local.list.map((c) => ({ ...c, place: placeName })).sort((x, y) => detail(y) - detail(x)),
    ];
    const result: SearchResult = { key, place: placeName, label: searches.length ? `${placeName} (${searches.join(", ")})` : placeName, companies, version: DETAILS_VERSION, partial: !(local.complete && offices.complete) };
    // A pause in the database must not lose an answer that took a minute to find.
    if (companies.length > 0) await saveSearch(result).catch(() => saveSearch(result)).catch((error) => console.error("Saving a search failed:", error instanceof Error ? error.name : "unknown error"));
    return { ok: true, result: onlyComplete(result) };
  } catch (error) {
    console.error("Company search failed:", error instanceof Error ? error.name : "unknown error");
    return { ok: false, message: "The map service didn't answer. Wait a moment and try again." };
  }
}
