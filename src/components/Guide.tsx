import { FOCUS } from "./Companies";

type Place = "workspace" | "companies" | "opportunities" | "insights";

const STEPS: { title: string; text: string; points: string[]; to: Place; button: string }[] = [
  {
    title: "Find companies in a place",
    text: "Type a state, city or area in Workspace, such as “give me data of Mumbai”. It covers the whole place. You can also ask for one kind of business, such as “hotels in Mumbai”.",
    points: ["You see only companies with a description, a website and an exact LinkedIn page.", "Each chat is saved in Recents, so you can open it again later.", "A new city or state can take about a minute. Places searched in the last few days open faster."],
    to: "workspace", button: "Open Workspace",
  },
  {
    title: "Check the list and download it",
    text: "Companies keeps the results of all your searches in one table.",
    points: ["See what each company does, its website, founder and LinkedIn page.", "Filter by type of business, then download the list as Excel or PDF."],
    to: "companies", button: "Open Companies",
  },
  {
    title: "Choose a company to help",
    text: "Opportunities shows the companies found in one of your chats. It is empty until a chat has found some.",
    points: ["Choose a chat by its name, such as “Companies in Mumbai”.", "Filter by type of business, then press Plan next to a company."],
    to: "opportunities", button: "Open Opportunities",
  },
  {
    title: "See who is ready for AI",
    text: "Insights puts the same chat’s companies on one graph. Higher means more public signs of AI. Further right means more public signs of modern technology.",
    points: ["The bottom right is the best place to pitch: good technology, few signs of AI.", "Click a dot to see what its scores are based on.", "The first check of a chat can take about a minute."],
    to: "insights", button: "Open Insights",
  },
  {
    title: "Make a plan and pitch it",
    text: "Press Plan next to a company. AI reads its public details and website, then writes a plan on a new page.",
    points: ["What they do, and who they serve.", "How AI can fit into their business, with four steps to bring it in.", "What we can build for them, best idea first.", "A short pitch to copy, and the whole plan as a PDF."],
    to: "opportunities", button: "Choose a company",
  },
];

const FACTS: [string, string][] = [
  ["Companies in a place", "Wikidata for companies with their head office there, OpenStreetMap for shops and branches, plus the companies’ own websites. Small or new companies may be missing."],
  ["AI and technology scores", "Company websites and public domain records, checked again after 30 days. They show public signs, not everything a company uses."],
  ["Plans and pitches", "Written by AI from public facts. If the AI is busy or has reached its daily limit, you get ready-made ideas for that type of business."],
  ["Percentages and effort", "Estimates to help you compare ideas. They are not measured results."],
  ["Your chats and plans", "Saved to your account. Other accounts can’t open them."],
];

export default function Guide({ onOpen }: { onOpen: (place: Place) => void }) {
  return (
    <div className="max-w-3xl pt-16">
      <h1 className="text-2xl font-medium tracking-[-0.02em]">How it works</h1>
      <p className="mt-2 text-base leading-relaxed text-white/80">Find a company, see where AI could save its people time, and leave with a plan and a pitch.</p>

      <ol className="mt-10">
        {STEPS.map((step, i) => (
          <li key={step.title} className="relative flex gap-5 pb-10 last:pb-0">
            {i < STEPS.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-4 top-8 w-px bg-white/20" />}
            <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-[#92291f] font-medium">{i + 1}</span>
            <div className="min-w-0 pt-1">
              <h2 className="text-lg font-medium leading-6 tracking-[-0.01em]">{step.title}</h2>
              <p className="mt-2 leading-relaxed text-white/80">{step.text}</p>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-white/80 marker:text-white/40">
                {step.points.map((point) => <li key={point}>{point}</li>)}
              </ul>
              <button onClick={() => onOpen(step.to)} className={`mt-4 h-9 rounded-[10px] border border-white/25 px-4 font-medium hover:bg-white/10 ${FOCUS}`}>{step.button}</button>
            </div>
          </li>
        ))}
      </ol>

      <h2 className="mt-14 text-lg font-medium tracking-[-0.01em]">Where the information comes from</h2>
      <dl className="mt-4 divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#1d1c1b] px-5">
        {FACTS.map(([name, text]) => (
          <div key={name} className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <dt className="font-medium">{name}</dt>
            <dd className="leading-relaxed text-white/80">{text}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-12 text-lg font-medium tracking-[-0.01em]">Keep a person in charge</h2>
      <p className="mt-2 leading-relaxed text-white/80">Every idea says what a person should still check. AI can be wrong, so read a plan before you share it, and talk to the company’s staff before you build anything.</p>
    </div>
  );
}
