import { getSessionUser } from "@/lib/auth";
import { isChatId, readChat } from "@/lib/chats";

/** Opens one saved chat. Server Actions wait in line behind a running search; this request doesn't. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const user = await getSessionUser();
    const chat = user && isChatId(id) ? await readChat(user.email, id) : null;
    return chat ? Response.json(chat, { headers: { "Cache-Control": "no-store" } }) : new Response(null, { status: 404 });
  } catch (error) {
    console.error("Opening a chat failed:", error instanceof Error ? error.name : "unknown error");
    return new Response(null, { status: 503 });
  }
}
