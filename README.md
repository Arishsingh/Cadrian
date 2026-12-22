# AI Opportunity Finder

Find a company, see where AI could save its people time, and leave with a plan and a pitch.

This is a concept project made for an interview. It is not an official Cadrian website, and the Cadrian name and logo belong to Cadrian.

## What it does

- **Workspace:** type a state, city or area in a chat and get its companies, with a description, website and LinkedIn page. Chats are saved.
- **Companies:** all results in one table, with Excel and PDF downloads.
- **Opportunities:** 205 companies in finance, insurance, financial technology and software that fit the kind of customer Cadrian describes.
- **Insights:** a graph of those companies by public signs of AI and technology.
- **Plan:** a page for one company with what they do, how AI can fit in, what to build and a short pitch. It can be saved as a PDF.

## Built with

Next.js 16, React 19, TypeScript, Tailwind CSS 4, Three.js, MongoDB and Groq.

## Run it

You need Node.js 22 or newer, pnpm and a MongoDB database (local or Atlas).

```bash
pnpm install
cp .env.example .env.local   # then fill it in
pnpm dev
```

Open http://localhost:3000. To use MongoDB Atlas, run `pnpm atlas` and follow the questions.

| Setting | Needed | What it is for |
|---|---|---|
| `MONGODB_URI` | Yes | Accounts, chats, plans and saved searches |
| `GROQ_API_KEY` | No | AI plans, chat answers and chat titles. Without it the app uses ready-made ideas and simple rules |

## Where the data comes from

- Companies: [OpenStreetMap](https://www.openstreetmap.org/copyright) (© OpenStreetMap contributors, ODbL), [Wikidata](https://www.wikidata.org) and the companies' own websites.
- AI and technology scores: company websites and public domain records, collected on 23 December 2026. They show public signs only, not everything a company uses.
- Plans and pitches are AI suggestions. Check them before you use them.
