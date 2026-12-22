"use client";

import { useState } from "react";
import { whatTheyDo } from "@/lib/companies";
import { INDUSTRIES, TARGETS, type Industry } from "@/lib/targets";
import { FOCUS, Founders, LinkedIn, Out, PlanLink, SELECT, siteName } from "./Companies";
import DownloadSheet from "./DownloadSheet";

const PAGE = 20;

/** Counts each value, biggest first. */
function count<T extends string>(values: T[]) {
  const counts = new Map<T, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** Companies of the size and industries that Cadrian says it works with. */
export default function Targets() {
  const [industry, setIndustry] = useState<Industry | "all">("all");
  const [country, setCountry] = useState("all");
  const [limit, setLimit] = useState(PAGE);
  const inCountry = TARGETS.filter((t) => country === "all" || t.country === country);
  const inIndustry = TARGETS.filter((t) => industry === "all" || t.industry === industry);
  const shown = inCountry.filter((t) => industry === "all" || t.industry === industry);
  const label = [industry === "all" ? "Cadrian targets" : INDUSTRIES[industry], country === "all" ? "" : country].filter(Boolean).join(", ");

  return (
    <section aria-labelledby="targets">
      <h1 id="targets" className="text-2xl font-medium tracking-[-0.02em]">Companies Cadrian could help</h1>
      <p className="mt-2 max-w-3xl text-white/75">
        Cadrian says it serves midsize and enterprise organizations, and its customer stories are in finance, mortgage technology and business software. These companies match that, with 200 to 10,000 people. They are ideas, not Cadrian’s customers. Press Plan to see what you could build for one.
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <select aria-label="Industry" value={industry} onChange={(e) => { setIndustry(e.target.value as Industry | "all"); setLimit(PAGE); }} className={SELECT}>
          <option value="all">All industries ({inCountry.length})</option>
          {count(inCountry.map((t) => t.industry)).map(([k, n]) => <option key={k} value={k}>{INDUSTRIES[k]} ({n})</option>)}
          {industry !== "all" && shown.length === 0 && <option value={industry}>{INDUSTRIES[industry]} (0)</option>}
        </select>
        <select aria-label="Country" value={country} onChange={(e) => { setCountry(e.target.value); setLimit(PAGE); }} className={SELECT}>
          <option value="all">All countries ({inIndustry.length})</option>
          {count(inIndustry.map((t) => t.country)).map(([k, n]) => <option key={k} value={k}>{k} ({n})</option>)}
          {country !== "all" && shown.length === 0 && <option value={country}>{country} (0)</option>}
        </select>
        {shown.length > 0 && <DownloadSheet companies={shown} label={label} />}
      </div>
      <p role="status" className="mt-4 text-white/75">{shown.length} {shown.length === 1 ? "company" : "companies"}</p>

      <div tabIndex={0} role="region" aria-label="Target companies table" className={`relative mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-[#1d1c1b] ${FOCUS}`}>
        <table className="w-full min-w-[960px] table-fixed text-left">
          <thead className="border-b border-white/10 text-white/65">
            <tr>
              <th className="w-[22%] px-4 py-3 font-medium">Company</th>
              <th className="w-[30%] px-4 py-3 font-medium">What they do</th>
              <th className="w-[15%] px-4 py-3 font-medium">Website</th>
              <th className="w-[13%] px-4 py-3 font-medium">Founder</th>
              <th className="w-[11%] px-4 py-3 font-medium">LinkedIn</th>
              <th className="w-[9%] px-4 py-3 font-medium"><span className="sr-only">Plan</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {shown.slice(0, limit).map((t) => (
              <tr key={t.id} className="align-top hover:bg-white/5">
                <td className="px-4 py-3">
                  <span className="font-medium">{t.name}</span>
                  <span className="block text-white/60">{t.type}, {t.country}</span>
                  <span className="block text-white/60">About {t.employees.toLocaleString("en-US")} people</span>
                </td>
                <td className="break-words px-4 py-3 text-white/80">{whatTheyDo(t)}</td>
                <td className="break-words px-4 py-3 text-white/80"><Out href={t.website!}>{siteName(t.website!)}</Out></td>
                <td className="px-4 py-3 text-white/80"><Founders company={t} /></td>
                <td className="px-4 py-3 text-white/80"><LinkedIn company={t} /></td>
                <td className="px-4 py-3">
                  <PlanLink id={t.id} label={`Plan ${t.name}`} className="inline-flex items-center border border-white/25 hover:bg-white/10">Plan</PlanLink>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown.length > limit && (
        <button onClick={() => setLimit(limit + PAGE)} className={`mt-3 h-9 rounded-lg px-4 font-medium underline-offset-4 hover:underline ${FOCUS}`}>Show more</button>
      )}
      <p className="mt-6 text-center text-xs text-white/60">
        From <Out href="https://www.wikidata.org">Wikidata</Out> and the companies’ own websites, December 2026. Staff numbers can be out of date.
      </p>
    </section>
  );
}
