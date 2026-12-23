import "server-only";
import { foundText, type ChatData, type ChatMessage, type ChatSummary, type ChatTitle, type ChatWork } from "./chatTypes";
import { DETAILS_VERSION } from "./companies";
import { getCollections } from "./db";
import { pack, unpack } from "./pack";
import { KEY_VERSION, readSearches } from "./savedSearches";

const RECENT = 50;

export const isChatId = (id: unknown): id is string => typeof id === "string" && /^[0-9a-f-]{36}$/.test(id);
const shorten = (text: string) => text.trim().replace(/\s+/g, " ").slice(0, 80);

/** Update rules that replace the title only with a clearer one. $literal stops typed text such as "$name" from being read as a command. */
const retitle = ({ text, level }: ChatTitle) => {
  const clearer = { $gt: [level, { $ifNull: ["$titleLevel", -1] }] };
  return {
    title: { $cond: [clearer, { $literal: shorten(text) }, "$title"] },
    titleLevel: { $cond: [clearer, level, "$titleLevel"] },
  };
};

/** The person's newest chats. Every read and write below also checks the owner's email. */
export async function listChats(email: string): Promise<ChatSummary[]> {
  const { chats } = await getCollections();
  const list = await chats.find({ email }, { projection: { _id: 0, id: 1, title: 1, "work.planFor": 1, "messages.from": 1, "results.key": 1 } }).sort({ updatedAt: -1 }).limit(RECENT).toArray();
  return list.map(({ id, title, work, messages, results }) => ({ id, title, found: Boolean(results?.length), plan: Boolean(work && !messages?.length) }));
}

export async function readChat(email: string, id: string): Promise<ChatData | null> {
  const { chats } = await getCollections();
  const chat = await chats.findOne({ id, email });
  if (!chat) return null;
  const results = new Map((chat.results ?? []).map((r) => [r.key, unpack(r.packed)]));
  // Lists saved with fewer details are replaced by a newer copy of the same search, if there is one.
  const outdated = [...results].filter(([key, r]) => r.version !== DETAILS_VERSION || !key.startsWith(`${KEY_VERSION}|`)).map(([key]) => key);
  for (const [key, result] of await readSearches(outdated)) results.set(key, result);
  return {
    messages: (chat.messages ?? []).map(({ from, text, key }) => {
      const result = key ? results.get(key) : undefined;
      // Written again from the list, so the number in the text always matches it.
      return { from, text: result ? foundText(result) : text, result };
    }),
    ...(chat.work ?? { items: [], ai: false, planFor: "" }),
  };
}

export async function removeChat(email: string, id: string) {
  await (await getCollections()).chats.deleteOne({ id, email });
}

/** Saves one question and its answer in one trip to the database. Returns null if that fails, so the person still gets the answer. */
export async function saveTurn(email: string, id: string, question: string, answer: ChatMessage, title: ChatTitle): Promise<ChatSummary | null> {
  try {
    const { chats } = await getCollections();
    const { result } = answer;
    const now = new Date();
    const turn = [{ from: "you", text: question }, { from: "bot", text: answer.text, ...(result && { key: result.key }) }];
    const results = { $ifNull: ["$results", []] };
    const chat = await chats.findOneAndUpdate(
      { id, email },
      [{
        $set: {
          createdAt: { $ifNull: ["$createdAt", now] },
          updatedAt: now,
          messages: { $slice: [{ $concatArrays: [{ $ifNull: ["$messages", []] }, { $literal: turn }] }, -200] },
          ...retitle(title),
          // Each list of companies is kept once per chat.
          ...(result && {
            results: { $slice: [{ $concatArrays: [{ $filter: { input: results, cond: { $ne: ["$$this.key", { $literal: result.key }] } } }, { $literal: [{ key: result.key, packed: pack(result) }] }] }, -20] },
          }),
        },
      }],
      { upsert: true, returnDocument: "after", projection: { title: 1, "results.key": 1 } },
    );
    return chat && { id, title: chat.title, found: Boolean(chat.results?.length) };
  } catch (error) {
    return failed(error);
  }
}

/** Joins the person's older chats with the same title into this one, so Recents never lists a chat twice. No message is lost. */
export async function joinSameTitle(email: string, { id, title }: ChatSummary) {
  try {
    const { chats } = await getCollections();
    const older = await chats.find({ email, title, id: { $ne: id }, "messages.0": { $exists: true } }).sort({ updatedAt: -1 }).toArray();
    for (const old of older) {
      const has = (await chats.findOne({ id, email }, { projection: { "results.key": 1 } }))?.results?.map((r) => r.key) ?? [];
      const { matchedCount } = await chats.updateOne({ id, email }, {
        $push: {
          messages: { $each: old.messages ?? [], $position: 0, $slice: -200 },
          results: { $each: (old.results ?? []).filter((r) => !has.includes(r.key)), $position: 0, $slice: -20 },
        },
        $min: { createdAt: old.createdAt },
      });
      // The older chat goes only when its messages are safe, and only if nothing was added to it meanwhile.
      if (matchedCount === 1) await chats.deleteOne({ id: old.id, email, updatedAt: old.updatedAt });
    }
  } catch (error) {
    failed(error);
  }
}

/** The person's earlier plan for this company, if there is one. */
export async function findPlan(email: string, planFor: string): Promise<{ id: string; work: ChatWork } | null> {
  const { chats } = await getCollections();
  const chat = await chats.findOne({ email, "work.planFor": planFor, "messages.0": { $exists: false } }, { projection: { id: 1, work: 1 }, sort: { updatedAt: -1 } });
  return chat?.work ? { id: chat.id, work: chat.work } : null;
}

export async function readPlan(email: string, id: string): Promise<ChatWork | null> {
  const { chats } = await getCollections();
  return (await chats.findOne({ id, email }, { projection: { work: 1 } }))?.work ?? null;
}

/** Every company the person has found, in their searches and in their chats. */
export async function findCompany(email: string, id: string) {
  const { users, chats } = await getCollections();
  const [user, list] = await Promise.all([
    users.findOne({ email }, { projection: { searchKeys: 1 } }),
    chats.find({ email }, { projection: { "results.key": 1 } }).sort({ updatedAt: -1 }).limit(RECENT).toArray(),
  ]);
  const keys = [...new Set([...(user?.searchKeys ?? []), ...list.flatMap((c) => c.results?.map((r) => r.key) ?? [])])];
  for (const result of (await readSearches(keys)).values()) {
    const company = result.companies.find((c) => c.id === id);
    if (company) return company;
  }
  // Shared searches are deleted after a week. A chat keeps its own copy.
  for await (const chat of chats.find({ email }, { projection: { results: 1 } }).sort({ updatedAt: -1 }).limit(RECENT)) {
    for (const { packed } of chat.results ?? []) {
      const company = unpack(packed).companies.find((c) => c.id === id);
      if (company) return company;
    }
  }
  return null;
}

/** Saves a plan in its chat. */
export async function saveWork(email: string, id: string, work: ChatWork): Promise<ChatSummary | null> {
  try {
    const { chats } = await getCollections();
    const now = new Date();
    const tasks = work.items.slice(0, 2).map((o) => o.title.toLowerCase()).join(" and ");
    const title: ChatTitle = { text: work.planFor ? `Plan for ${work.planFor}` : `Automate ${tasks}`, level: 2 };
    const chat = await chats.findOneAndUpdate(
      { id, email },
      [{ $set: { work: { $literal: work }, updatedAt: now, createdAt: { $ifNull: ["$createdAt", now] }, ...retitle(title) } }],
      { upsert: true, returnDocument: "after", projection: { title: 1 } },
    );
    return chat && { id, title: chat.title, plan: true };
  } catch (error) {
    return failed(error);
  }
}

function failed(error: unknown) {
  console.error("Saving a chat failed:", error instanceof Error ? error.name : "unknown error");
  return null;
}
