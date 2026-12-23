"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { EFFORT, EFFORT_COLOR } from "@/lib/analyse";
import type { PlanCompany } from "@/lib/chatTypes";
import { planCompany } from "@/lib/planActions";
import type { FullPlan } from "@/lib/planCompany";
import { downloadPlan } from "@/lib/planPdf";
import { serverProblem } from "@/lib/serverProblem";
import { FOCUS, Out, siteName } from "./Companies";


/** One numbered part of the page. */
function Part({ id, title, intro, children }: { id: string; title: string; intro?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-16">
      <h2 id={id} className="text-2xl font-medium tracking-[-0.02em]">{title}</h2>
      {intro && <p className="mt-2 max-w-2xl text-white/75">{intro}</p>}
      {children}
    </section>
  );
}

function CopyPitch({ text }: { text: string }) {
  const [label, setLabel] = useState("Copy pitch");
  return (
    <button
      onClick={() => navigator.clipboard.writeText(text).then(() => setLabel("Copied"), () => setLabel("Couldn’t copy. Select the text instead"))}
      className={`mt-6 h-9 rounded-[10px] bg-white px-4 font-medium text-stone-900 hover:bg-stone-200 ${FOCUS}`}
    >
      <span aria-live="polite">{label}</span>
    </button>
  );
}

type Props = { saved: FullPlan; company?: undefined } | { saved?: undefined; company: PlanCompany };

/** One company's plan on its own page: what they do, how AI fits, what to build, and a pitch. */
export default function Plan({ saved, company: wanted }: Props) {
  const [plan, setPlan] = useState(saved ?? null);
  const [problem, setProblem] = useState("");
  const [pdfFailed, setPdfFailed] = useState(false);
  const asked = useRef(false);
  const company = plan?.company ?? wanted ?? saved!.company;

  const make = useCallback(async (id: string) => {
    try {
      const answer = await planCompany(id);
      if (!answer.ok) return setProblem(answer.message);
      setPlan(answer.plan);
      if (!answer.chat) return;
      // A refresh then opens the saved plan instead of making it again.
      window.history.replaceState(null, "", `/plan/${answer.chat.id}`);
    } catch (error) {
      setProblem(serverProblem(error));
    }
  }, []);

  useEffect(() => {
    if (!wanted || asked.current) return;
    asked.current = true; // React runs effects twice while developing. The AI must be asked only once.
    make(wanted.id);
  }, [wanted, make]);

  useEffect(() => {
    document.title = `Plan for ${company.name}`;
  }, [company.name]);

  return (
    <main data-silent className="relative min-h-svh bg-[#111] font-inter text-sm text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-120 bg-linear-to-b from-[#92291f] via-[#4a1a1a] via-45% to-transparent" />
      <header className="relative flex h-14 items-center justify-between border-b border-white/10 px-5 md:px-8">
        <Image src="/cadrian-logo.svg" alt="Cadrian" width={946} height={258} unoptimized loading="eager" className="h-6 w-auto" />
        <Link href="/dashboard" className={`rounded-lg px-2 py-1.5 font-medium text-white/80 hover:text-white ${FOCUS}`}>Dashboard</Link>
      </header>

      <div className="relative mx-auto max-w-5xl px-5 pb-20 pt-14 md:px-8">
        <h1 className="text-3xl font-medium tracking-[-0.03em] md:text-4xl">AI plan for {company.name}</h1>
        {!plan && company.about && <p className="mt-3 max-w-2xl text-base text-white/80">{company.about}</p>}
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-white/75">
          <span className="first-letter:uppercase">{company.type}</span>
          {company.place && <span>{company.place}</span>}
          {company.employees && <span>About {company.employees.toLocaleString("en-US")} people</span>}
          {company.website && <Out href={company.website}>{siteName(company.website)}</Out>}
          {company.linkedin && <Out href={company.linkedin}>LinkedIn</Out>}
        </p>

        {!plan && !problem && (
          <div role="status" className="mt-14 rounded-2xl border border-white/10 bg-[#1d1c1b] p-8">
            <p className="text-lg font-medium">Making the plan…</p>
            <p className="mt-1 text-white/75">AI is reading about this company. It can take 10 to 15 seconds.</p>
          </div>
        )}

        {problem && (
          <div role="alert" className="mt-14 rounded-2xl border border-white/10 bg-[#1d1c1b] p-8">
            <p className="text-lg font-medium">{problem}</p>
            <button onClick={() => { setProblem(""); if (wanted) make(wanted.id); }} className={`mt-4 h-9 rounded-[10px] bg-white px-4 font-medium text-stone-900 hover:bg-stone-200 ${FOCUS}`}>Try again</button>
          </div>
        )}

        {plan && (
          <>
            <button
              onClick={() => { setPdfFailed(false); downloadPlan(plan).catch(() => setPdfFailed(true)); }}
              className={`mt-6 h-9 rounded-[10px] bg-white px-4 font-medium text-stone-900 hover:bg-stone-200 ${FOCUS}`}
            >
              {pdfFailed ? "PDF failed. Try again" : "Download PDF"}
            </button>

            <Part id="about" title="What they do">
              <p className="mt-4 max-w-3xl text-lg leading-relaxed text-white/90">{plan.overview.summary}</p>
              <p className="mt-4"><span className="text-white/60">Who they serve: </span>{plan.overview.customers}</p>
            </Part>

            <Part id="integrate" title="How AI can fit into their business" intro="Three parts of the work where AI could help, and how to bring it in.">
              <div className="mt-6 overflow-x-auto rounded-2xl border border-white/10 bg-[#1d1c1b]">
                <table className="w-full min-w-[640px] table-fixed text-left leading-relaxed">
                  <thead className="border-b border-white/10 text-white/60">
                    <tr><th className="w-[22%] px-6 py-3 font-medium">Part of the work</th><th className="px-6 py-3 font-medium">How it usually works today</th><th className="px-6 py-3 font-medium">With AI</th></tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {plan.areas.map((a) => (
                      <tr key={a.name} className="align-top"><th scope="row" className="px-6 py-4 font-medium">{a.name}</th><td className="px-6 py-4 text-white/75">{a.today}</td><td className="px-6 py-4">{a.withAI}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h3 className="mt-10 text-lg font-medium">Four steps to bring it in</h3>
              <ol className="mt-6">
                {plan.steps.map((s, i) => (
                  <li key={s.title} className="relative grid grid-cols-[2rem_1fr] gap-x-5 pb-9 last:pb-0">
                    {i < plan.steps.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-4 top-8 w-px bg-white/20" />}
                    <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-[#92291f] font-medium">{i + 1}</span>
                    <div className="pt-1">
                      <h4 className="text-base font-medium leading-6">{s.title}</h4>
                      <p className="mt-1.5 max-w-2xl leading-relaxed text-white/80">{s.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </Part>

            <Part id="build" title="What we can build for them" intro="The best place to start comes first: the most work AI could take on for the least effort to build.">
              <ol className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-[#1d1c1b]">
                {plan.items.map((o, i) => (
                  <li key={o.title} className="grid gap-x-10 gap-y-4 border-b border-white/10 p-6 last:border-0 md:grid-cols-[1fr_1fr]">
                    <div>
                      <h3 className="text-lg font-medium">{i + 1}. {o.title}</h3>
                      <p className="mt-1.5 text-white/85">{o.solution}.</p>
                      <p className="mt-4 flex items-center gap-2 text-white/75">
                        <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: EFFORT_COLOR[o.effort] }} />
                        {EFFORT[o.effort]} effort to build
                      </p>
                      <p className="mt-1 text-white/75">AI could handle about {o.automation}% of this task</p>
                    </div>
                    <dl className="grid content-start gap-3">
                      <div><dt className="text-white/60">Why it could fit</dt><dd>{o.source}</dd></div>
                      {o.worksWith && <div><dt className="text-white/60">Works with</dt><dd>{o.worksWith}</dd></div>}
                      <div><dt className="text-white/60">A person still checks</dt><dd>{o.humanCheck}</dd></div>
                    </dl>
                  </li>
                ))}
              </ol>
            </Part>

            <Part id="pitch" title="The pitch" intro="A short message you can send to them. Check it and add your name first.">
              <div className="mt-6 max-w-3xl rounded-2xl border border-white/10 bg-[#1d1c1b] p-6 md:p-8">
                <p className="text-lg font-medium">{plan.pitch.subject}</p>
                <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-white/90">{plan.pitch.body}</p>
                <CopyPitch text={`${plan.pitch.subject}\n\n${plan.pitch.body}`} />
              </div>
            </Part>

            <p className="mt-14 max-w-2xl text-white/65">
              {plan.ai ? "AI suggested this plan from public facts and the company’s website." : "These are ready-made ideas for this type of company."} It is a starting point, so ask the company’s staff before you build. Percentages are estimates.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
