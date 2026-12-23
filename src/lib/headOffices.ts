import "server-only";
import type { Company, Founder, Kind } from "./companies";
import { brandPage } from "./linkedin";

const HEADERS = { "User-Agent": "local-business-finder/0.1", Accept: "application/sparql-results+json", "Content-Type": "application/x-www-form-urlencoded" };
const WIKIDATA = "https://query.wikidata.org/sparql";
/** A copy of Wikidata that is faster for whole states, but limits how often it can be asked. */
const COPY = "https://qlever.cs.uni-freiburg.de/api/wikidata";
const PREFIXES = "PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX schema: <http://schema.org/> PREFIX wikibase: <http://wikiba.se/ontology#> ";
const MOST = 1500;
const BATCH = 200;

type Row = Record<string, { value: string } | undefined>;

async function ask(server: string, query: string, ms: number): Promise<Row[]> {
  const response = await fetch(server, { method: "POST", headers: HEADERS, body: new URLSearchParams({ query: PREFIXES + query }), signal: AbortSignal.timeout(ms) });
  if (!response.ok) throw new Error(`Wikidata returned ${response.status}`);
  return (await response.json()).results.bindings;
}

const idOf = (row: Row) => row.c!.value.split("/").pop()!;

const BUSINESS = /compan|business|enterprise|corporation|start-?up|conglomerate|partnership/i;
const ALSO = /bank|insur|financ|brokerage|stock exchange|brand|retail|store|shop|chain|hotel|restaurant|hospital|clinic|medical|school|college|universit|education|software|\bapp|platform|online|web|service|manufactur|publish|newspaper|magazine|studio|broadcast|television|airline|agency|developer|label|firm|market/i;
const NOT_BUSINESS = /political|government|consulate|embass|club|sport|governing|diocese|union|museum|association|society|religio|temple|church|pageant|regulat|registration|law enforcement|central bank|nonprofit|non-governmental|charit|council|authority|index|series|former|channel|^film$/i;

/** Wikidata also lists clubs, parties and public offices. Only businesses, schools and hospitals are kept. */
const isCompany = (types: string[]) => types.some((t) => BUSINESS.test(t)) || (types.some((t) => ALSO.test(t)) && !types.some((t) => NOT_BUSINESS.test(t)));

const KIND_WORDS: [Kind, RegExp][] = [
  ["health", /hospital|clinic|medical (cent|organi)|diagnostic|healthcare/i],
  ["education", /school|college|universit|academic institution|educational (institution|organi)|business education/i],
  ["finance", /bank|financ|insur|invest|stock ?broker|brokerage|credit|securities|exchange|mutual fund|accounting|audit/i],
  ["hotel", /hotel|resort|hospitality/i],
  ["food", /restaurant|caf[eé]|fast food|coffee chain|food delivery/i],
  ["legal", /law firm|legal/i],
  ["property", /real estate|property|housing/i],
  ["software", /software|\bapps?\b|saas|information technology|\bIT\b|technology company|online|platform|web|internet|dot-com|e-?commerce|video game|tech/i],
  ["shop", /retail|store|supermarket|shop|jewel|fashion|clothing/i],
];
const kindFrom = (text: string): Kind => KIND_WORDS.find(([, words]) => words.test(text))?.[0] ?? "office";

const PLAIN = /^(business|company|enterprise|business enterprise|organization|public company|privately held company|private (limited )?company|limited company|subsidiary company|brand|website|startup company)$/i;

/** Active companies whose head office is anywhere inside a city, state or country. `complete` is false when a part could not be read. */
export async function fromHeadOffices(placeId: string, place: string, wanted: RegExp[]): Promise<{ list: Company[]; complete: boolean }> {
  if (!/^Q\d+$/.test(placeId)) return { list: [], complete: true };
  const query = `SELECT ?c ?li WHERE { ?hq wdt:P131* wd:${placeId} . ?c wdt:P159 ?hq . ?c wdt:P856 ?site . OPTIONAL { ?c wdt:P4264 ?li } } LIMIT 8000`;
  let rows: Row[];
  try {
    rows = await Promise.any([ask(WIKIDATA, query, 20_000), ask(COPY, query, 20_000)]);
  } catch {
    return { list: [], complete: false };
  }
  // Companies with a known LinkedIn page come first, in case the place has more than the limit.
  const ids = [...new Set([...rows.filter((r) => r.li), ...rows].map(idOf))].slice(0, MOST);
  const batches = Array.from({ length: Math.ceil(ids.length / BATCH) }, (_, i) => ids.slice(i * BATCH, i * BATCH + BATCH));
  let complete = true;
  const details = new Map<string, { row: Row; types: Set<string> }>();
  const founders = new Map<string, Map<string, Founder>>();
  const read = async (server: string, list: string[]) => {
    const these = `VALUES ?c { ${list.map((id) => `wd:${id}`).join(" ")} }`;
    const [facts, people] = await Promise.all([
      ask(server, `SELECT ?c ?name ?about ?site ?li ?type ?city ?known WHERE { ${these} ?c rdfs:label ?name . FILTER(LANG(?name)="en") ?c wdt:P856 ?site . FILTER NOT EXISTS { ?c wdt:P576 ?end } OPTIONAL { ?c wikibase:sitelinks ?known } OPTIONAL { ?c wdt:P4264 ?li } OPTIONAL { ?c schema:description ?about . FILTER(LANG(?about)="en") } OPTIONAL { ?c wdt:P31 ?t . ?t rdfs:label ?type . FILTER(LANG(?type)="en") } OPTIONAL { ?c wdt:P159 ?h . ?h rdfs:label ?city . FILTER(LANG(?city)="en") } }`, 12_000),
      ask(server, `SELECT ?c ?f ?person ?li WHERE { ${these} ?c wdt:P112 ?f . ?f wdt:P31 wd:Q5 . ?f rdfs:label ?person . FILTER(LANG(?person)="en") FILTER NOT EXISTS { ?f wdt:P570 ?died } OPTIONAL { ?f wdt:P6634 ?li } }`, 12_000),
    ]);
    for (const row of facts) {
      const known = details.get(idOf(row)) ?? { row, types: new Set<string>() };
      if (row.type) known.types.add(row.type.value);
      details.set(idOf(row), known);
    }
    for (const row of people) {
      const own = founders.get(idOf(row)) ?? new Map<string, Founder>();
      own.set(row.f!.value, { name: row.person!.value, linkedin: row.li && `https://www.linkedin.com/in/${encodeURIComponent(row.li.value)}/` });
      founders.set(idOf(row), own);
    }
  };
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let batch = batches.shift(); batch; batch = batches.shift()) {
      const list = batch;
      await read(WIKIDATA, list).catch(() => read(COPY, list)).catch(() => read(WIKIDATA, list)).catch(() => { complete = false; });
    }
  }));

  // Best known first, by how many Wikipedia pages and similar pages a company has.
  const known = (d: { row: Row }) => Number(d.row.known?.value ?? 0);
  const list = [...details].sort(([, a], [, b]) => known(b) - known(a)).flatMap(([id, { row, types: found }]): Company[] => {
    const types = [...found];
    const about = row.about?.value;
    const text = `${types.join(", ")} ${about ?? ""}`;
    if (!isCompany(types) || (wanted.length > 0 && !wanted.some((w) => w.test(text)))) return [];
    const website = URL.canParse(row.site!.value) ? new URL(row.site!.value) : null;
    if (!website || !/^https?:$/.test(website.protocol)) return [];
    const people = [...(founders.get(id)?.values() ?? [])];
    return [{
      id, name: row.name!.value, kind: kindFrom(text), type: types.find((t) => !PLAIN.test(t)) ?? "company",
      address: row.city && !place.startsWith(row.city.value) ? `${row.city.value}, ${place}` : place, place, website: website.href,
      about: about && about[0].toUpperCase() + about.slice(1),
      mapUrl: `https://www.wikidata.org/wiki/${id}`, founders: people.length ? people : undefined,
      linkedin: brandPage(row.li?.value, row.name!.value),
    }];
  });
  return { list, complete };
}
