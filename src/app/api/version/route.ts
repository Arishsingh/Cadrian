import { connection } from "next/server";

/** The version that is online now. Open pages compare it with their own. */
export async function GET() {
  await connection();
  return Response.json({ version: process.env.APP_VERSION }, { headers: { "Cache-Control": "no-store" } });
}
