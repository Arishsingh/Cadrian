import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies, headers } from "next/headers";
import { io } from "next/cache";
import { getCollections, isDatabaseConfigured } from "./db";

const scryptAsync = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>;
export const COOKIE = "session";
const DAY = 24 * 60 * 60;

export type SessionUser = { email: string; name?: string };

/** Stored as "salt:hash". The original password cannot be read back from it. */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 64);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export async function checkPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":").map((part) => Buffer.from(part, "hex"));
  return timingSafeEqual(await scryptAsync(password, salt, 64), hash);
}

// Only a hash of the token is stored, so a leaked database cannot be used to log in.
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function startSession(user: SessionUser, remember: boolean) {
  const token = randomBytes(32).toString("base64url");
  const seconds = remember ? 30 * DAY : DAY;
  const { sessions } = await getCollections();
  await sessions.insertOne({
    tokenHash: hashToken(token),
    email: user.email,
    ...(user.name ? { name: user.name } : {}),
    expiresAt: new Date(Date.now() + seconds * 1000),
  });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: (await headers()).get("x-forwarded-proto") === "https",
    path: "/",
    // Without maxAge the cookie ends when the browser closes.
    ...(remember ? { maxAge: seconds } : {}),
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  jar.delete(COOKIE);
  if (token) await (await getCollections()).sessions.deleteOne({ tokenHash: hashToken(token) });
}

/** Logs the person out everywhere except this browser. */
export async function endOtherSessions(email: string) {
  const token = (await cookies()).get(COOKIE)?.value;
  if (token) await (await getCollections()).sessions.deleteMany({ email, tokenHash: { $ne: hashToken(token) } });
}

export async function findSession(token: string) {
  if (!isDatabaseConfigured()) return null;
  const { sessions } = await getCollections();
  return sessions.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !isDatabaseConfigured()) return null;
  await io(); // Login checks must run for each request, never ahead of time.
  const session = await findSession(token);
  return session ? { email: session.email, name: session.name } : null;
}
