
const SERVICES = [
  { title: "Plan", text: "Look at how a team works today and find the tasks where AI would help most." },
  { title: "Build", text: "Make custom workflows and agents that fit the tools and rules the business already has." },
  { title: "Expand", text: "Prove it with one team first, then bring it to the rest of the company." },
];

const STEPS = [
  { title: "Describe the work", text: "Write down the weekly tasks and roughly how many hours each one takes." },
  { title: "See what to build first", text: "Tasks are ranked by the hours they could save against the effort to build them." },
  { title: "Check, then pilot", text: "A person reviews each suggestion and tests the best one with a small team." },
];

const SECTION = "px-6 py-24 md:px-14 md:py-36";
const HEADING = "rise text-4xl tracking-[-0.04em] md:text-6xl";

export default function Sections() {
  return (
    <>
      <main>
        <section id="what-we-do" className={`${SECTION} grid gap-12 lg:grid-cols-[2fr_3fr]`}>
          <h2 className={HEADING}>What we do</h2>
          <div>
            <p className="rise max-w-2xl text-2xl leading-snug tracking-[-0.02em] md:text-3xl">
              We help businesses use AI in their daily work, with systems made for the way each one runs.
            </p>
            <dl className="mt-14">
              {SERVICES.map((s) => (
                <div key={s.title} className="rise grid gap-2 border-t border-white/20 py-7 md:grid-cols-[1fr_2fr]">
                  <dt className="text-2xl tracking-[-0.02em]">{s.title}</dt>
                  <dd className="max-w-lg text-lg text-white/70">{s.text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="vision" className={`${SECTION} bg-[#3a1d14]`}>
          <h2 className="rise text-2xl tracking-[-0.02em] text-white/80">My vision</h2>
          <p className="rise mt-8 max-w-6xl text-4xl leading-[1.08] tracking-[-0.04em] text-balance md:text-7xl">
            AI should take the busywork and leave the decisions to people.
          </p>
          <p className="rise mt-10 max-w-xl text-lg text-white/80">
            Many companies want AI but don&apos;t know where to begin. I want any business to see its best first step
            clearly, before it spends money building the wrong thing.
          </p>
        </section>

        <section id="how-it-works" className={SECTION}>
          <h2 className={HEADING}>How it works</h2>
          <ol className="mt-14 grid gap-10 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rise border-t border-white/20 pt-6">
                <h3 className="text-2xl tracking-[-0.02em]">{i + 1}. {s.title}</h3>
                <p className="mt-3 max-w-sm text-lg text-white/70">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="border-t border-white/20 px-6 py-12 md:px-14">
        <div className="flex flex-wrap items-end justify-between gap-8">
          <p className="text-5xl tracking-[-0.065em] md:text-7xl">Cadrian</p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-3">
            <a className="hover:underline" href="#what-we-do">What we do</a>
            <a className="hover:underline" href="#vision">My vision</a>
            <a className="hover:underline" href="#how-it-works">How it works</a>
            <a className="hover:underline" href="#finder">Find opportunities</a>
          </nav>
        </div>
        <p className="mt-10 text-sm text-white/60">Concept project. Not an official Cadrian website.</p>
      </footer>
    </>
  );
}
