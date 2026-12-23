import { findCompanies } from "@/lib/findCompanies";

/** Answers one chat message. This address stays the same when the site is updated, so a page that is already open keeps working. */
export async function POST(request: Request) {
  // Other websites can't send this type without permission, so they can't write in a person's chat.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return new Response(null, { status: 415 });
  const body = (await request.json().catch(() => null)) as { text?: unknown; chatId?: unknown } | null;
  try {
    return Response.json(await findCompanies(body?.text, body?.chatId));
  } catch (error) {
    console.error("Answering failed:", error instanceof Error ? error.name : "unknown error");
    return new Response(null, { status: 503 });
  }
}
