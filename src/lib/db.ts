import "server-only";
import { MongoClient, type Binary, type Collection } from "mongodb";
import type { ChatWork } from "./chatTypes";
import type { Signals } from "./readiness";

/** nameKey is the name in lower case. People log in with it, so it must be unique. */
export type User = { name?: string; nameKey?: string; email: string; passwordHash: string; createdAt: Date; lastLoginAt: Date; searchKeys?: string[] };
export type Session = { tokenHash: string; email: string; name?: string; expiresAt: Date };
/** Saved company searches, so repeating one is instant. */
export type SavedSearch = { key: string; packed: Binary; savedAt: Date };
/** A saved chat. Messages point to their companies by key. Unlike searches, chats are kept until the person deletes them. */
export type SavedChat = {
  id: string; email: string; title: string; titleLevel?: number; createdAt: Date; updatedAt: Date;
  messages?: { from: "you" | "bot"; text: string; key?: string }[]; results?: { key: string; packed: Binary }[]; work?: ChatWork;
};
/** Public signs of AI and technology, by a company's domain. */
export type SavedSignals = { domain: string; signals: Signals; savedAt: Date };
type Collections = { users: Collection<User>; sessions: Collection<Session>; searches: Collection<SavedSearch>; chats: Collection<SavedChat>; signals: Collection<SavedSignals> };

// Kept on globalThis so reloads during development reuse one connection.
const store = globalThis as unknown as { collections?: Promise<Collections> };

async function connect(uri: string): Promise<Collections> {
  // Without these limits a lost reply would block a login forever. When a reply takes
  // too long the connection is dropped, and the driver retries the read or write once.
  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 10_000,
    connectTimeoutMS: 5_000,
    socketTimeoutMS: 5_000,
    waitQueueTimeoutMS: 10_000,
  });
  try {
    await client.connect();
    const db = client.db("opportunity_finder");
    const users = db.collection<User>("users");
    const sessions = db.collection<Session>("sessions");
    const searches = db.collection<SavedSearch>("searches");
    const chats = db.collection<SavedChat>("chats");
    const signals = db.collection<SavedSignals>("signals");
    // One at a time, so that only one connection has to be opened.
    await users.createIndex({ email: 1 }, { unique: true });
    // Accounts without a nameKey are skipped by this rule.
    await users.createIndex({ nameKey: 1 }, { unique: true, partialFilterExpression: { nameKey: { $type: "string" } } });
    await sessions.createIndex({ tokenHash: 1 }, { unique: true });
    // MongoDB deletes sessions by itself once they expire.
    await sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    await searches.createIndex({ key: 1 }, { unique: true });
    await searches.createIndex({ savedAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });
    await chats.createIndex({ id: 1 }, { unique: true });
    await chats.createIndex({ email: 1, updatedAt: -1 });
    await signals.createIndex({ domain: 1 }, { unique: true });
    await signals.createIndex({ savedAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });
    return { users, sessions, searches, chats, signals };
  } catch (error) {
    await client.close().catch(() => {});
    throw error;
  }
}

export const isDatabaseConfigured = () => Boolean(process.env.MONGODB_URI);

export function getCollections(): Promise<Collections> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  // One quick retry covers a dropped connection.
  store.collections ??= connect(uri).catch(() => connect(uri)).catch((error) => {
    store.collections = undefined; // Try again on the next request.
    throw error;
  });
  return store.collections;
}
