"use client";

import { useState, type ReactNode } from "react";
import { countByKind, KINDS, whatTheyDo, type Kind } from "@/lib/companies";
import type { ChatCompany } from "./ChatCompanies";
import { Credit, FOCUS, Founders, LinkedIn, Out, PlanLink, SELECT, siteName } from "./Companies";
import DownloadSheet from "./DownloadSheet";

const PAGE = 20;

/** The companies found in one chat, each with a button to plan what could be built for it. */
export default function Opportunities({ title, companies, menu }: { title: string; companies: ChatCompany[]; menu: ReactNode }) {
  const [kind, setKind] = useState<Kind | "all">("all");
  const [limit, setLimit] = useState(PAGE);
  const shown = companies.filter((c) => kind === "all" || c.kind === kind);

  return (
    <section aria-labelledby="opportunities" className="pt-16">
      <h1 id="opportunities" className="text-2xl font-medium tracking-[-0.02em]">{title}</h1>
      <p className="mt-2 max-w-3xl text-white/75">These companies come from this chat. A company with several branches is shown once. Press Plan to see what you could build for one.</p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {menu}
        <select aria-label="Business type" value={kind} onChange={(e) => { setKind(e.target.value as Kind | "all"); setLimit(PAGE); }} className={SELECT}>
          <option value="all">All types ({companies.length})</option>
          {countByKind(companies).map(([k, n]) => <option key={k} value={k}>{KINDS[k].label} ({n})</option>)}
        </select>
        <DownloadSheet companies={shown} label={title} />
      </div>
      <p role="status" className="mt-4 text-white/75">{shown.length} {shown.length === 1 ? "company" : "companies"}</p>

      <div tabIndex={0} role="region" aria-label="Opportunities table" className={`relative mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-[#1d1c1b] ${FOCUS}`}>
        <table className="w-full min-w-[960px] table-fixed text-left">
          <thead className="border-b border-white/10 text-white/65">
            <tr>
              <th className="w-[22%] px-4 py-3 font-medium">Company</th>
              <th className="w-[28%] px-4 py-3 font-medium">What they do</th>
              <th className="w-[17%] px-4 py-3 font-medium">Website</th>
              <th className="w-[12%] px-4 py-3 font-medium">Founder</th>
              <th className="w-[12%] px-4 py-3 font-medium">LinkedIn</th>
              <th className="w-[9%] px-4 py-3 font-medium"><span className="sr-only">Plan</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {shown.slice(0, limit).map((c) => (
              <tr key={c.id} className="align-top hover:bg-white/5">
                <td className="px-4 py-3">
                  <span className="font-medium">{c.name}</span>
                  <span className="block text-white/60 first-letter:uppercase">{c.type}</span>
                  <span className="block text-white/60">{c.place.split(",")[0]}{c.branches > 1 && `, ${c.branches} branches`}</span>
                </td>
                <td className="break-words px-4 py-3 text-white/80">{whatTheyDo(c)}</td>
                <td className="break-words px-4 py-3 text-white/80">{c.website && <Out href={c.website}>{siteName(c.website)}</Out>}</td>
                <td className="px-4 py-3 text-white/80"><Founders company={c} /></td>
                <td className="px-4 py-3 text-white/80"><LinkedIn company={c} /></td>
                <td className="px-4 py-3">
                  <PlanLink id={c.id} label={`Plan ${c.name}`} className="inline-flex items-center border border-white/25 hover:bg-white/10">Plan</PlanLink>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown.length > limit && <button onClick={() => setLimit(limit + PAGE)} className={`mt-3 h-9 rounded-lg px-4 font-medium underline-offset-4 hover:underline ${FOCUS}`}>Show more</button>}
      <Credit />
    </section>
  );
}
