import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import Plan from "@/components/Plan";
import { getSessionUser } from "@/lib/auth";
import { isChatId, readPlan } from "@/lib/chats";
import { companyById, fillIn, outdated } from "@/lib/planCompany";

export const metadata: Metadata = { title: "AI plan" };

type Props = { params: Promise<{ id: string }> };

export default function PlanPage({ params }: Props) {
  return (
    <Suspense fallback={<p role="status" className="grid min-h-svh place-items-center bg-[#111] font-inter text-sm text-white/70">Opening the plan…</p>}>
      <SignedIn params={params} />
    </Suspense>
  );
}

/** The address has a saved plan's id, or a company's id when the plan still has to be made. */
async function SignedIn({ params }: Props) {
  const [{ id: raw }, user] = await Promise.all([params, getSessionUser()]);
  if (!user) redirect("/login");
  let id = raw;
  try {
    id = decodeURIComponent(raw);
  } catch {} // A broken address is simply not found.
  if (isChatId(id)) {
    const work = await readPlan(user.email, id);
    // An older plan is made again, so it gets every part of the page.
    const old = work && outdated(work);
    const company = old && (await companyById(user.email, old.id));
    if (company) return <Plan company={company} />;
    if (work) return <Plan saved={fillIn(work)} />;
  } else {
    const company = await companyById(user.email, id);
    if (company) return <Plan company={company} />;
  }
  return (
    <main className="grid min-h-svh place-content-center justify-items-center bg-[#111] p-6 text-center font-inter text-sm text-white">
      <h1 className="text-2xl font-medium tracking-[-0.02em]">This plan wasn’t found</h1>
      <p className="mt-2 text-white/75">It may have been deleted. Open Opportunities and press Plan again.</p>
      <Link href="/dashboard" className="mt-5 flex h-9 items-center rounded-[10px] bg-white px-4 font-medium text-stone-900 hover:bg-stone-200">Go to the dashboard</Link>
    </main>
  );
}
