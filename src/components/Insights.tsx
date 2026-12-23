"use client";

import { useEffect, useMemo, useState, type MouseEvent, type ReactNode } from "react";
import { countByKind, KINDS, type Company, type Kind } from "@/lib/companies";
import { score, type Signals } from "@/lib/readiness";
import { FOCUS, Out, PlanLink, SELECT } from "./Companies";

const PAGE = 10;
const ROUNDS = 6;
const DOT = 6;
const REACH = 24; // How close the pointer must be to a dot, in pixels.
const COLOR = "#338ced";

const GROUPS = {
  ready: "Good tech, little AI",
  both: "Strong in both",
  early: "Early in both",
  ahead: "AI ahead of tech",
} as const;
type Group = keyof typeof GROUPS;

type Point = Company & { signals: Signals; ai: number; tech: number; group: Group; dx: number; dy: number };

/** Several companies can share a score, so each dot moves a few pixels to a free spot next to its true place. */
function place(companies: Company[], signals: Record<string, Signals>): Point[] {
  const placed: { x: number; y: number }[] = [];
  return companies.filter((c) => signals[c.id]).map((c) => {
    const { ai, tech } = score(signals[c.id]);
    const group: Group = tech >= 50 ? (ai >= 50 ? "both" : "ready") : ai >= 50 ? "ahead" : "early";
    const x = tech * 8, y = ai * 4.4;
    for (let i = 0; ; i++) {
      const turn = i * 2.4, far = 4.5 * Math.sqrt(i);
      const dx = far * Math.cos(turn), dy = far * Math.sin(turn);
      if (i < 400 && placed.some((p) => Math.hypot(p.x - x - dx, p.y - y - dy) < DOT * 2 + 1)) continue;
      placed.push({ x: x + dx, y: y + dy });
      return { ...c, signals: signals[c.id], ai, tech, group, dx, dy };
    }
  });
}

const byRoom = (a: Point, b: Point) => b.tech - b.ai - (a.tech - a.ai) || a.name.localeCompare(b.name);

const list = (names: string[]) => new Intl.ListFormat("en").format(names);

function Evidence({ point }: { point: Point }) {
  const s = point.signals;
  const rows: [string, string][] = [
    ["AI accounts", s.aiTools.length ? list(s.aiTools) : "None found"],
    ["AI on its website", !s.read ? "The website couldn’t be read, so the AI score could be higher" : s.mentions || s.aiPage ? `${s.mentions} ${s.mentions === 1 ? "mention" : "mentions"} on the home page${s.aiPage ? ", and a page about AI" : ""}` : "Not mentioned on the home page"],
    ["Cloud and hosting", list([...s.cloud, ...(s.mail ? [s.mail] : [])]) || "None found"],
    ["Work tools", list(s.work) || "None found"],
    ["Developer tools", list([...s.dev, ...(s.api ? ["API or developer page"] : [])]) || "None found"],
    ["Security", list([...s.safety, ...(s.hsts ? ["Secure connections only"] : [])]) || "None found"],
  ];
  return (
    <section aria-labelledby="picked" className="rounded-2xl border border-white/10 bg-[#1d1c1b] p-5">
      <h2 id="picked" className="text-lg font-medium tracking-[-0.01em]">{point.name}</h2>
      <p className="mt-1 text-white/65 first-letter:uppercase">{point.type}, {point.place.split(",")[0]}</p>
      <p className="mt-4">AI {point.ai}, technology {point.tech}</p>
      <p className="text-white/65">{GROUPS[point.group]}</p>
      <dl className="mt-4 space-y-3">
        {rows.map(([name, value]) => (
          <div key={name}>
            <dt className="text-white/60">{name}</dt>
            <dd className="break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <PlanLink id={point.id} label={`Plan ${point.name}`} className="mt-5 inline-flex items-center bg-white text-stone-900 hover:bg-stone-200">See what we can build</PlanLink>
    </section>
  );
}

/** Scores already read for a chat, so going back to it is instant. */
const seen = new Map<string, Record<string, Signals>>();

type Props = { chatId: string; title: string; companies: Company[]; menu: ReactNode };

/** Reads the scores of one chat's companies, then draws them. */
export default function Insights({ chatId, title, companies, menu }: Props) {
  const key = `${chatId} ${companies.map((c) => c.id).join()}`;
  const [signals, setSignals] = useState(() => seen.get(key));
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);
  const left = signals ? companies.filter((c) => !signals[c.id]).length : companies.length;

  // The saved scores come first. The rest is checked in rounds, and each round adds more dots.
  useEffect(() => {
    if (left === 0 || failed || round >= ROUNDS) return;
    const stop = new AbortController();
    fetch(`/api/signals/${chatId}${round === 0 ? "?saved" : ""}`, { signal: stop.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((found: Record<string, Signals>) => { seen.set(key, found); setSignals(found); setRound(round + 1); })
      .catch(() => { if (!stop.signal.aborted) setFailed(true); });
    return () => stop.abort();
  }, [left, failed, round, key, chatId]);

  const points = useMemo(() => (signals ? place(companies, signals) : []), [companies, signals]);
  if (points.length > 0) return <Graph title={title} points={points} menu={menu} left={left} checking={!failed && round < ROUNDS} />;
  return (
    <div className="pt-16">
      <h1 className="text-2xl font-medium tracking-[-0.02em]">{title}</h1>
      <div className="mt-6">{menu}</div>
      {failed || round >= ROUNDS ? (
        <>
          <p role="status" className="mt-6 text-white/75">The scores couldn’t be read.</p>
          <button onClick={() => { setSignals(undefined); setFailed(false); setRound(0); }} className={`mt-5 h-9 rounded-[10px] bg-white px-4 font-medium text-stone-900 hover:bg-stone-200 ${FOCUS}`}>Try again</button>
        </>
      ) : <p role="status" className="mt-6 text-white/75">Checking {companies.length} {companies.length === 1 ? "company" : "companies"} for signs of AI and technology. The first time can take about a minute.</p>}
    </div>
  );
}

function Graph({ title, points, menu, left, checking }: { title: string; points: Point[]; menu: ReactNode; left: number; checking: boolean }) {
  const [kind, setKind] = useState<Kind | "all">("all");
  const [group, setGroup] = useState<Group | "all">("all");
  const [pickedId, setPickedId] = useState(() => [...points].sort(byRoom)[0].id);
  const [hoverId, setHoverId] = useState("");
  const [limit, setLimit] = useState(PAGE);

  const inPlot = points.filter((p) => kind === "all" || p.kind === kind);
  const rows = inPlot.filter((p) => group === "all" || p.group === group).sort(byRoom);
  const picked = points.find((p) => p.id === pickedId) ?? points[0];
  const hover = inPlot.find((p) => p.id === hoverId);
  const size = (g: Group) => inPlot.filter((p) => p.group === g).length;

  function nearest(e: MouseEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    let best = "", least = REACH;
    for (const p of inPlot) {
      const far = Math.hypot(box.left + (p.tech / 100) * box.width + p.dx - e.clientX, box.top + (1 - p.ai / 100) * box.height + p.dy - e.clientY);
      if (far < least) [best, least] = [p.id, far];
    }
    return best;
  }

  const spot = (p: Point) => ({ left: `calc(${p.tech}% + ${p.dx}px)`, top: `calc(${100 - p.ai}% + ${p.dy}px)` });
  const label = (p: Point) => (
    <div style={spot(p)} className={`pointer-events-none absolute z-10 w-max max-w-44 rounded-lg border border-white/20 bg-[#262523] px-2.5 py-1.5 ${p.tech > 50 ? "-translate-x-full -ml-3" : "ml-3"} ${p.ai > 50 ? "mt-2" : "-mt-2 -translate-y-full"}`}>
      <span className="block font-medium">{p.name}</span>
      <span className="block text-xs text-white/70">AI {p.ai}, technology {p.tech}</span>
    </div>
  );
  const corner = (g: Group, right = false) => (
    <span className={right ? "text-right" : ""}>{GROUPS[g]} <span className="text-white/60">({size(g)})</span></span>
  );

  return (
    <div className="pt-16">
      <h1 className="text-2xl font-medium tracking-[-0.02em]">{title}</h1>
      <p className="mt-2 max-w-3xl text-white/75">
        Where this chat’s companies stand on AI and technology. Each dot is one company. Higher means more public signs of AI. Further right means more public signs of modern technology. The bottom right is the best place to pitch: the technology is there, but there are few signs of AI yet.
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {menu}
        <select aria-label="Business type" value={kind} onChange={(e) => { setKind(e.target.value as Kind | "all"); setLimit(PAGE); }} className={SELECT}>
          <option value="all">All types</option>
          {countByKind(points).map(([k, n]) => <option key={k} value={k}>{KINDS[k].label} ({n})</option>)}
        </select>
        <select aria-label="Find a company" value={pickedId} onChange={(e) => { setPickedId(e.target.value); setKind("all"); }} className={`${SELECT} max-w-56`}>
          {[...points].sort((a, b) => a.name.localeCompare(b.name)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <p role="status" className="text-white/75">{inPlot.length} {inPlot.length === 1 ? "company" : "companies"}{left > 0 && (checking ? `. Checking ${left} more…` : `. ${left} couldn’t be checked in time`)}</p>
      </div>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
        <figure className="rounded-2xl border border-white/10 bg-[#171615] p-4 sm:p-5">
          <figcaption className="flex flex-wrap gap-x-5 gap-y-2 text-white/75">
            <span className="flex items-center gap-2"><span className="size-3 rounded-full" style={{ background: COLOR }} />One company</span>
            <span className="flex items-center gap-2"><span className="size-3 rounded-full border-2 border-white/70" />Website couldn’t be read</span>
          </figcaption>
          <div className="mt-5 grid grid-cols-[1.75rem_minmax(0,1fr)] text-white/75">
            <div className="col-start-2 grid grid-cols-2 gap-3 pb-6">{corner("ahead")}{corner("both", true)}</div>
            <div aria-hidden="true" className="relative text-xs text-white/60">
              {[0, 50, 100].map((n) => <span key={n} className="absolute right-3 -translate-y-1/2" style={{ top: `${100 - n}%` }}>{n}</span>)}
              <span className="absolute left-0 top-1/4 -translate-x-1/2 -rotate-90 whitespace-nowrap">More AI</span>
            </div>
            <div
              data-plot
              onPointerMove={(e) => setHoverId(nearest(e))}
              onPointerLeave={() => setHoverId("")}
              onClick={(e) => { const id = nearest(e); if (id) setPickedId(id); }}
              className={`relative h-88 sm:h-110 ${hoverId ? "cursor-pointer" : ""}`}
            >
              <svg role="img" aria-label={`Graph of ${inPlot.length} companies by AI and technology. ${(Object.keys(GROUPS) as Group[]).map((g) => `${GROUPS[g]}: ${size(g)}`).join(". ")}. The table below has every score.`} className="absolute inset-0 size-full overflow-visible">
                <rect x="50%" y="50%" width="50%" height="50%" fill="white" fillOpacity="0.05" />
                {["0%", "50%", "100%"].map((at) => (
                  <g key={at} stroke="white" strokeOpacity={at === "50%" ? 0.22 : 0.1}><line x1={at} x2={at} y1="0" y2="100%" /><line y1={at} y2={at} x1="0" x2="100%" /></g>
                ))}
                {inPlot.map((p) => {
                  const read = p.signals.read, big = p.id === hoverId || p.id === pickedId;
                  return <circle key={p.id} cx={`${p.tech}%`} cy={`${100 - p.ai}%`} r={big ? DOT + 2.5 : read ? DOT : DOT - 1} transform={`translate(${p.dx} ${p.dy})`} fill={read ? COLOR : "#171615"} stroke={big ? "white" : read ? "#171615" : COLOR} strokeWidth={big || !read ? 2 : 1} />;
                })}
              </svg>
              {inPlot.includes(picked) && !(hover && hover !== picked) && label(picked)}
              {hover && hover !== picked && label(hover)}
            </div>
            <div aria-hidden="true" className="relative col-start-2 mt-6 h-5 text-xs text-white/60">
              <span className="absolute left-0">0</span><span className="absolute left-1/2 -translate-x-1/2">50</span><span className="absolute right-0">100</span>
              <span className="absolute left-3/4 -translate-x-1/2">More technology</span>
            </div>
            <div className="col-start-2 grid grid-cols-2 gap-3 pt-2">{corner("early")}{corner("ready", true)}</div>
          </div>
        </figure>
        <Evidence point={picked} />
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-medium tracking-[-0.01em]">Most room for AI first</h2>
        <select aria-label="Group" value={group} onChange={(e) => { setGroup(e.target.value as Group | "all"); setLimit(PAGE); }} className={`${SELECT} max-w-72`}>
          <option value="all">All groups ({inPlot.length})</option>
          {(Object.keys(GROUPS) as Group[]).map((g) => <option key={g} value={g}>{GROUPS[g]} ({size(g)})</option>)}
        </select>
      </div>
      <div tabIndex={0} role="region" aria-label="Company scores table" className={`relative mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-[#1d1c1b] ${FOCUS}`}>
        <table className="w-full min-w-[760px] table-fixed text-left">
          <thead className="border-b border-white/10 text-white/65">
            <tr>
              <th className="w-[30%] px-4 py-3 font-medium">Company</th>
              <th className="w-[12%] px-4 py-3 text-right font-medium">Technology</th>
              <th className="w-[8%] px-4 py-3 text-right font-medium">AI</th>
              <th className="w-[20%] px-4 py-3 font-medium">Group</th>
              <th className="w-[20%] px-4 py-3 font-medium">AI accounts</th>
              <th className="w-[10%] px-4 py-3 font-medium"><span className="sr-only">Plan</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {rows.slice(0, limit).map((p) => (
              <tr key={p.id} className="align-top hover:bg-white/5">
                <td className="px-4 py-3"><span className="font-medium">{p.name}</span><span className="block text-white/60 first-letter:uppercase">{p.type}</span></td>
                <td className="px-4 py-3 text-right tabular-nums">{p.tech}</td>
                <td className="px-4 py-3 text-right tabular-nums">{p.ai}</td>
                <td className="px-4 py-3 text-white/80">{GROUPS[p.group]}</td>
                <td className="px-4 py-3 text-white/80">{list(p.signals.aiTools) || "None found"}</td>
                <td className="px-4 py-3"><PlanLink id={p.id} label={`Plan ${p.name}`} className="inline-flex items-center border border-white/25 hover:bg-white/10">Plan</PlanLink></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-white/75">No companies match these choices.</td></tr>}
          </tbody>
        </table>
      </div>
      {rows.length > limit && <button onClick={() => setLimit(limit + PAGE)} className={`mt-3 h-9 rounded-lg px-4 font-medium underline-offset-4 hover:underline ${FOCUS}`}>Show more</button>}

      <details className="mt-8 max-w-3xl text-white/75">
        <summary className={`w-fit cursor-pointer rounded font-medium text-white ${FOCUS}`}>How the scores work</summary>
        <p className="mt-3"><b className="font-medium text-white">AI, up to 100:</b> up to 50 for accounts with AI companies such as OpenAI and Anthropic, up to 30 for how often the home page talks about AI, and 20 for having a page about AI.</p>
        <p className="mt-2"><b className="font-medium text-white">Technology, up to 100:</b> 20 for a known cloud or hosting service, 15 for Microsoft 365 or Google Workspace, and up to 30 for work tools, 20 for developer tools and 15 for security.</p>
        <p className="mt-2">Accounts come from public <Out href="https://en.wikipedia.org/wiki/TXT_record">domain records</Out>. They show that a company registered with a tool, not how much it uses it. Companies can also use tools that leave no public sign, so a low score does not prove that something is missing. A branch of a chain gets the scores of its whole brand. Scores are checked again after 30 days.</p>
      </details>
    </div>
  );
}
