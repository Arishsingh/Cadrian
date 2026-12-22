import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import Dashboard from "@/components/Dashboard";
import { getSessionUser } from "@/lib/auth";
import { listChats } from "@/lib/chats";
import { getSavedSearches } from "@/lib/savedSearches";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <Suspense fallback={<p role="status" className="grid min-h-svh place-items-center text-white/70">Opening your dashboard…</p>}>
      <SignedIn />
    </Suspense>
  );
}

async function SignedIn() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const [saved, chats] = await Promise.all([getSavedSearches(user.email), listChats(user.email)]);
  // The key clears one person's notes if somebody else signs in.
  return <Dashboard key={user.email} name={user.name ?? user.email} email={user.email} saved={saved} savedChats={chats} />;
}
