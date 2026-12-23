"use server";

import { redirect } from "next/navigation";
import { MongoServerError } from "mongodb";
import { checkPassword, endOtherSessions, endSession, getSessionUser, hashPassword, startSession } from "./auth";
import { getCollections, isDatabaseConfigured } from "./db";

export type SignInResult = { ok: true } | { ok: false; message: string };

const fail = (message: string): SignInResult => ({ ok: false, message });
const NOT_CONNECTED = "MongoDB isn't connected yet. Add MONGODB_URI to .env.local.";

// Arguments come from the browser, so check them before they reach the database.
function cleanEmail(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const email = input.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

function cleanName(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const name = input.trim().replace(/\s+/g, " ");
  return name && name.length <= 80 ? name : null;
}

function databaseError(error: unknown): SignInResult {
  console.error("Account request failed:", error instanceof Error ? error.name : "unknown error");
  return fail("Couldn't reach the database. Check the connection and try again.");
}

export async function signIn(nameInput: string, password: string, remember: boolean): Promise<SignInResult> {
  const name = cleanName(nameInput);
  if (!name) return fail("Enter your name.");
  if (typeof password !== "string" || !password || password.length > 200) return fail("Enter your password.");
  if (!isDatabaseConfigured()) return fail(NOT_CONNECTED);

  try {
    const { users } = await getCollections();
    const user = await users.findOne({ nameKey: name.toLowerCase() });
    // One message for both cases, so it doesn't reveal which names have accounts.
    if (!user || !(await checkPassword(password, user.passwordHash))) return fail("That name and password don't match an account.");
    await users.updateOne({ email: user.email }, { $set: { lastLoginAt: new Date() } });
    await startSession(user, remember === true);
    return { ok: true };
  } catch (error) {
    return databaseError(error);
  }
}

export async function signUp(nameInput: string, emailInput: string, password: string, remember: boolean): Promise<SignInResult> {
  const name = cleanName(nameInput);
  if (!name) return fail("Enter your name.");
  const email = cleanEmail(emailInput);
  if (!email) return fail("Enter a valid email address.");
  if (typeof password !== "string" || password.length < 8 || password.length > 200) return fail("Use a password with at least 8 characters.");
  if (!isDatabaseConfigured()) return fail(NOT_CONNECTED);

  try {
    const { users } = await getCollections();
    const now = new Date();
    await users.insertOne({ name, nameKey: name.toLowerCase(), email, passwordHash: await hashPassword(password), createdAt: now, lastLoginAt: now });
    await startSession({ email, name }, remember === true);
    return { ok: true };
  } catch (error) {
    // The unique indexes reject a name or email that is already used.
    if (error instanceof MongoServerError && error.code === 11000) {
      try {
        // Someone who already has this account, and knows its password, is simply logged in.
        const { users } = await getCollections();
        const user = await users.findOne({ email });
        if (user && (await checkPassword(password, user.passwordHash))) {
          await users.updateOne({ email }, { $set: { lastLoginAt: new Date() } });
          await startSession(user, remember === true);
          return { ok: true };
        }
        if (user) return fail("This email already has an account with a different password. Sign in instead.");
      } catch (again) {
        return databaseError(again);
      }
      if (error.keyPattern?.nameKey) return fail("That name is already taken. Try adding your last name.");
      return fail("This account already exists. Sign in instead.");
    }
    return databaseError(error);
  }
}

export async function signOut() {
  await endSession();
  redirect("/login");
}

export async function changePassword(current: string, next: string): Promise<SignInResult> {
  if (typeof current !== "string" || !current || current.length > 200) return fail("Enter your current password.");
  if (typeof next !== "string" || next.length < 8 || next.length > 200) return fail("Use a new password with at least 8 characters.");
  try {
    const session = await getSessionUser();
    if (!session) return fail("Your login has ended. Sign in again.");
    const { users } = await getCollections();
    const user = await users.findOne({ email: session.email });
    if (!user || !(await checkPassword(current, user.passwordHash))) return fail("Your current password isn't right.");
    await users.updateOne({ email: user.email }, { $set: { passwordHash: await hashPassword(next) } });
    await endOtherSessions(user.email);
    return { ok: true };
  } catch (error) {
    return databaseError(error);
  }
}

/** Empties this person's Companies page. */
export async function clearCompanies(): Promise<SignInResult> {
  try {
    const session = await getSessionUser();
    if (!session) return fail("Your login has ended. Sign in again.");
    await (await getCollections()).users.updateOne({ email: session.email }, { $set: { searchKeys: [] } });
    return { ok: true };
  } catch (error) {
    return databaseError(error);
  }
}
