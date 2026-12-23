/** Words a person may type, and the phrase the map service understands. */
export const WORDS: [RegExp, string][] = [
  [/dentist|dental/i, "dentist"], [/clinic|doctor|health/i, "clinic"], [/hospital/i, "hospital"], [/hotel/i, "hotel"],
  [/restaurant|food/i, "restaurant"], [/caf[eé]|coffee/i, "cafe"], [/\blaw|legal/i, "lawyer"],
  [/estate|property|realtor/i, "estate agent"], [/account/i, "accountant"], [/insurance/i, "insurance"],
  [/\bbank/i, "bank"], [/school/i, "school"], [/college/i, "college"], [/pharmac|chemist/i, "pharmacy"], [/supermarket|grocer/i, "supermarket"],
  [/software|\bit\b(?= (compan|firm|service))|\btech/i, "software company"],
];

const ASK = "a an the all any some every each more most top best big biggest large good according give gimme get show find fetch list lists search look looking bring send tell share provide need want wants wanna require i im me my we us you u can could would will should please pls plz kindly just now also is are there which what whats who whose do does have has that this it for of in on near around at from about to by with and out up hi hello hey ok okay so then only";
const DATA = "data details detail info information record records name names list lists compnay comapny compny comany company companies compnaies comapnies compnies companys business businesses firm firms office offices organisation organisations organization organizations startup startups employer employers corporate corporates";
const WHERE = "whole entire full complete city state area region district country town locality location place inside within across located based";
const EXTRA = new Set(`${ASK} ${DATA} ${WHERE}`.split(" "));
/** After the place only these are extra, so "Mexico City" and "New York State" stay whole. */
const EXTRA_AFTER = new Set(`${DATA} please pls plz now also too only thanks ok for me here`.split(" "));
const REQUEST = new RegExp(`\\b(${DATA.replaceAll(" ", "|")})\\b`, "i");
const TYPE_WORD = /^(real|estate|agents?|agency|agencies|services?|chains?|shops?|stores?|insurers?)$/i;

const bare = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const isType = (word: string) => TYPE_WORD.test(word) || WORDS.some(([w]) => w.test(word)) || /^(it|tech)$/i.test(word);

/**
 * Finds the place and the business types in a message without using AI, as in "give me data of Mumbai" or "hotels in Bandra, Mumbai".
 * `sure` is true when the message clearly asks for companies in a place.
 */
export function readRequest(message: string) {
  const text = message.trim().replace(/[?.!]+$/, "");
  const words = text.split(/\s+/);
  const joins = words.findIndex((w, i) => i > 0 && /^(in|near|around|at|of|from|for|within|across|inside)$/i.test(w) && words.slice(0, i).every((b) => EXTRA.has(bare(b)) || isType(b)));
  let start = 0, end = words.length;
  // A business word such as "hotels" is only extra when a place follows it, as in "hotels in Pune".
  while (start < end && (EXTRA.has(bare(words[start])) || !bare(words[start]) || (start < joins && isType(words[start])))) start++;
  while (end > start && (EXTRA_AFTER.has(bare(words[end - 1])) || (end - start > 1 && isType(words[end - 1])))) end--;
  const place = words.slice(start, end).join(" ").replace(/^[,\s]+|[,\s]+$/g, "");
  const around = `${words.slice(0, start).join(" ")} | ${words.slice(end).join(" ")}`;
  const searches = WORDS.filter(([word]) => word.test(around)).map(([, phrase]) => phrase);
  const asked = searches.length > 0 || REQUEST.test(around);
  return { place, searches, sure: Boolean(place) && asked && place.split(/\s+/).length <= 5 };
}
