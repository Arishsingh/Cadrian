import "server-only";
import { gunzipSync, gzipSync } from "node:zlib";
import { Binary } from "mongodb";
import { onlyComplete, type SearchResult } from "./companies";

/** Company lists are compressed before saving. Full size, one list took 2 to 5 seconds to come back from Atlas. */
export const pack = (result: SearchResult) => new Binary(gzipSync(JSON.stringify(result)));
export const unpackAll = (packed: Binary): SearchResult => JSON.parse(gunzipSync(packed.value()).toString());
/** Saved searches keep every company, so the rule for what to show is applied here, on the way out. */
export const unpack = (packed: Binary) => onlyComplete(unpackAll(packed));
