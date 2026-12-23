import { getSessionUser } from "@/lib/auth";
import { isChatId, readChat } from "@/lib/chats";
import { allCompanies } from "@/lib/companies";
import { readSignals } from "@/lib/readSignals";

/** Public signs of AI and technology for every company found in one chat. With "?saved" only those already known are sent, at once. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const user = await getSessionUser();
    const chat = user && isChatId(id) ? await readChat(user.email, id) : null;
    if (!chat) return new Response(null, { status: 404 });
    const companies = allCompanies(chat.messages.flatMap((m) => m.result ?? []));
    return Response.json(await readSignals(companies, new URL(request.url).searchParams.has("saved")), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Reading signals failed:", error instanceof Error ? error.name : "unknown error");
    return new Response(null, { status: 503 });
  }
}
