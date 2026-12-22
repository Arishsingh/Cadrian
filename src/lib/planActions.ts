"use server";

import { getSessionUser } from "./auth";
import type { ChatSummary } from "./chatTypes";
import { companyById, makePlan, type FullPlan } from "./planCompany";

export type PlanResult = { ok: true; plan: FullPlan; chat: ChatSummary | null } | { ok: false; message: string };

/** Makes the plan for one company. Only the id comes from the page, so nobody can send made-up details to the AI. */
export async function planCompany(companyId: string): Promise<PlanResult> {
  if (typeof companyId !== "string" || companyId.length > 100) return { ok: false, message: "This company wasn't found." };
  try {
    const user = await getSessionUser();
    if (!user) return { ok: false, message: "Your login has ended. Sign in again." };
    const company = await companyById(user.email, companyId);
    if (!company) return { ok: false, message: "This company wasn't found. Search its location again." };
    return { ok: true, ...(await makePlan(user.email, company)) };
  } catch (error) {
    console.error("Making a plan failed:", error instanceof Error ? error.name : "unknown error");
    return { ok: false, message: "Couldn't reach the database. Try again." };
  }
}
