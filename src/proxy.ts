import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, findSession } from "@/lib/auth";

/** The home, login and register pages are for people who are logged out. Everyone else goes to the dashboard until they log out. */
export async function proxy(request: NextRequest) {
  const token = request.cookies.get(COOKIE)?.value;
  if (!token || !["GET", "HEAD"].includes(request.method)) return NextResponse.next();
  try {
    if (await findSession(token)) return NextResponse.redirect(new URL("/dashboard", request.url));
  } catch (error) {
    // Without the database nobody can be recognised, so the page opens as usual.
    console.error("Checking the login failed", error instanceof Error ? error.message : error);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/", "/login", "/register"] };
