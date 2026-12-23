"use client";

import { useState, type ReactNode } from "react";
import { allCompanies, countByKind, googleMapsUrl, ideasFor, KINDS, linkedInLinks, whatTheyDo, type Company, type Kind, type SearchResult } from "@/lib/companies";
import DownloadSheet from "./DownloadSheet";

export const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
export const SELECT = `h-9 max-w-full rounded-[10px] border border-white/20 bg-[#1d1c1b] px-3 font-medium ${FOCUS}`;
const PAGE = 50;

export function Out({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noreferrer" className={`underline underline-offset-4 hover:text-white ${FOCUS}`}>{children}</a>;
}

/** Opens the company's plan in a new tab, so the list stays where it is. */
export function PlanLink({ id, label, className, children }: { id: string; label?: string; className: string; children: ReactNode }) {
  return <a href={`/plan/${encodeURIComponent(id)}`} target="_blank" rel="noopener" aria-label={label} className={`h-9 rounded-[10px] px-4 font-medium ${FOCUS} ${className}`}>{children}</a>;
}

export const siteName = (url: string) => new URL(url).hostname.replace(/^www\./, "");

export function Founders({ company }: { company: Company }) {
  if (!company.founders) return <span className="text-white/55">Not listed</span>;
  return <>{company.founders.map((f) => f.name).join(", ")}{company.brand && <span className="text-white/60"> (brand)</span>}</>;
}

export function LinkedIn({ company }: { company: Company }) {
  return linkedInLinks(company).map((l) => <span key={l.url} className="block"><Out href={l.url}>{l.label}</Out></span>);
}

export default function Companies({ results }: { results: SearchResult[] }) {
  const [place, setPlace] = useState(results[0].key);
  const [kind, setKind] = useState<Kind | "all">("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const result = results.find((r) => r.key === place);
  const inPlace = result ? result.companies : allCompanies(results);
  const shown = kind === "all" ? inPlace : inPlace.filter((c) => c.kind === kind);
  const current = inPlace.find((c) => c.id === openId);
  const label = result ? result.label : "All locations";

  if (current) return <Details company={current} onBack={() => setOpenId(null)} />;

  return (
    <div className="pt-16">
      <h1 className="text-2xl font-medium tracking-[-0.02em]">{shown.length} {shown.length === 1 ? "company" : "companies"}</h1>
      <p className="mt-2 text-white/75">Only companies with a website, a description and an exact LinkedIn page are shown. LinkedIn links come from company websites and open data.</p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <select aria-label="Location" value={place} onChange={(e) => { setPlace(e.target.value); setKind("all"); setLimit(PAGE); }} className={SELECT}>
          {results.length > 1 && <option value="all">All locations</option>}
          {results.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
        </select>
        <select aria-label="Business type" value={kind} onChange={(e) => { setKind(e.target.value as Kind | "all"); setLimit(PAGE); }} className={SELECT}>
          <option value="all">All types</option>
          {countByKind(inPlace).map(([k, n]) => <option key={k} value={k}>{KINDS[k].label} ({n})</option>)}
        </select>
        <DownloadSheet companies={shown} label={label} />
      </div>

      <div tabIndex={0} role="region" aria-label="Companies table" className={`mt-5 overflow-x-auto rounded-2xl border border-white/10 bg-[#1d1c1b] ${FOCUS}`}>
        <table className="w-full min-w-[900px] table-fixed text-left">
          <thead className="border-b border-white/10 text-white/65">
            <tr>
              <th className="w-[24%] px-4 py-3 font-medium">Company</th>
              <th className="w-[28%] px-4 py-3 font-medium">What they do</th>
              <th className="w-[18%] px-4 py-3 font-medium">Website</th>
              <th className="w-[15%] px-4 py-3 font-medium">Founder</th>
              <th className="w-[15%] px-4 py-3 font-medium">LinkedIn</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {shown.slice(0, limit).map((c) => (
              <tr key={c.id} className="align-top hover:bg-white/5">
                <td className="px-4 py-3">
                  <button onClick={() => setOpenId(c.id)} className={`text-left font-medium underline-offset-4 hover:underline ${FOCUS}`}>{c.name}</button>
                  <span className="block text-white/60 first-letter:uppercase">{c.type}</span>
                </td>
                <td className="px-4 py-3 text-white/80">{whatTheyDo(c)}</td>
                <td className="break-words px-4 py-3 text-white/80">{c.website ? <Out href={c.website}>{siteName(c.website)}</Out> : <span className="text-white/55">Not listed</span>}</td>
                <td className="px-4 py-3 text-white/80"><Founders company={c} /></td>
                <td className="px-4 py-3 text-white/80"><LinkedIn company={c} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown.length > limit && (
        <button onClick={() => setLimit(limit + PAGE)} className={`mt-3 h-9 rounded-lg px-4 font-medium underline-offset-4 hover:underline ${FOCUS}`}>Show more</button>
      )}
      <Credit />
    </div>
  );
}

export function Credit() {
  return (
    <p className="mt-8 text-center text-xs text-white/60">
      Company data © <Out href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</Out>. Founders from <Out href="https://www.wikidata.org">Wikidata</Out>.
    </p>
  );
}

function Details({ company: c, onBack }: { company: Company; onBack: () => void }) {
  return (
    <div className="mx-auto max-w-2xl pt-10">
      <button onClick={onBack} className={`h-9 rounded-lg font-medium text-white/75 hover:text-white ${FOCUS}`}>← All companies</button>
      <article className="mt-3 rounded-2xl border border-white/10 bg-[#1d1c1b] p-6 leading-relaxed">
        <h1 className="text-xl font-medium">{c.name}</h1>
        <p className="mt-1">{whatTheyDo(c)}</p>
        <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 break-words">
          <dt className="text-white/60">Type</dt><dd className="first-letter:uppercase">{c.type}</dd>
          <dt className="text-white/60">Website</dt><dd>{c.website ? <Out href={c.website}>{siteName(c.website)}</Out> : "Not listed"}</dd>
          <dt className="text-white/60">Founder</dt><dd><Founders company={c} /></dd>
          <dt className="text-white/60">LinkedIn</dt><dd><LinkedIn company={c} /></dd>
          <dt className="text-white/60">Phone</dt><dd>{c.phone ? <a href={`tel:${c.phone.split(/[;,]/)[0].replace(/[^\d+]/g, "")}`} className="underline underline-offset-4">{c.phone}</a> : "Not listed"}</dd>
          <dt className="text-white/60">Address</dt><dd>{c.address || c.place}</dd>
          {c.hours && (<><dt className="text-white/60">Hours</dt><dd>{c.hours}</dd></>)}
        </dl>
        <h2 className="mt-7 font-medium">Where AI could fit</h2>
        <p className="text-white/75">Common tasks for this type of business. Ask the company before you plan anything.</p>
        <ul className="mt-3 divide-y divide-white/10">
          {ideasFor(c.kind).map((o) => (
            <li key={o.title} className="py-3">
              <p className="font-medium">{o.title}</p>
              <p>{o.solution}.</p>
              <p className="text-white/70">Human check: {o.humanCheck.toLowerCase()}.</p>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
          <PlanLink id={c.id} className="flex items-center bg-white text-stone-900 hover:bg-stone-200">Plan this company</PlanLink>
          <Out href={googleMapsUrl(c)}>Open in Google Maps</Out>
        </div>
      </article>
      <Credit />
    </div>
  );
}
