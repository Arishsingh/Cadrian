import "server-only";
import type { SearchResult } from "./companies";
import { getCollections } from "./db";
import { pack, unpack, unpackAll } from "./pack";

/** Every company in a saved search, including those with missing details. */
export async function readSearch(key: string): Promise<SearchResult | null> {
  const { searches } = await getCollections();
  const found = await searches.findOne({ key, packed: { $exists: true } });
  return found && unpackAll(found.packed);
}

export async function saveSearch(result: SearchResult) {
  const { searches } = await getCollections();
  await searches.updateOne({ key: result.key }, { $set: { packed: pack(result), savedAt: new Date() } }, { upsert: true });
}

/** The complete companies of several saved searches, by key. */
export async function readSearches(keys: string[]) {
  if (keys.length === 0) return new Map<string, SearchResult>();
  const { searches } = await getCollections();
  const list = await searches.find({ key: { $in: keys }, packed: { $exists: true } }).toArray();
  return new Map(list.map((s) => [s.key, unpack(s.packed)]));
}

/** The person's own recent searches, newest first. */
export async function getSavedSearches(email: string): Promise<SearchResult[]> {
  const { users } = await getCollections();
  const keys = (await users.findOne({ email }, { projection: { searchKeys: 1 } }))?.searchKeys ?? [];
  const found = await readSearches(keys);
  return keys.flatMap((key) => found.get(key) ?? []).filter((r) => r.companies.length > 0);
}

/** Puts a search first in the person's Companies list. If it fails, only that list misses out, not the answer. */
export async function rememberSearch(email: string, key: string) {
  try {
    const { users } = await getCollections();
    const others = { $filter: { input: { $ifNull: ["$searchKeys", []] }, cond: { $ne: ["$$this", { $literal: key }] } } };
    await users.updateOne({ email }, [{ $set: { searchKeys: { $slice: [{ $concatArrays: [{ $literal: [key] }, others] }, 20] } } }]);
  } catch (error) {
    console.error("Updating the company list failed:", error instanceof Error ? error.name : "unknown error");
  }
}
