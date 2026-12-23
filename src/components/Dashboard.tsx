"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { allCompanies, type SearchResult } from "@/lib/companies";
import { deleteChat } from "@/lib/chatActions";
import { EMPTY_CHAT, type ChatData, type ChatMessage, type ChatSummary } from "@/lib/chatTypes";
import type { ChatAnswer } from "@/lib/findCompanies";

import AccountMenu from "./AccountMenu";
import Chat from "./Chat";
import ChatCompanies from "./ChatCompanies";
import Companies from "./Companies";
import Guide from "./Guide";
import RecentChats from "./RecentChats";
import { serverProblem } from "@/lib/serverProblem";
import Settings from "./Settings";
import { useLatestVersion } from "./useLatestVersion";

const Opportunities = dynamic(() => import("./Opportunities"), { loading: () => <p className="pt-10 text-white/75">Loading companies…</p> });
const Insights = dynamic(() => import("./Insights"), { loading: () => <p className="pt-10 text-white/75">Loading the graph…</p> });

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

const VIEWS = {
  workspace: { label: "Workspace", icon: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M17 14v6 M14 17h6" },
  companies: { label: "Companies", icon: "M4 21V5l8-2v18 M12 9h8v12 M2 21h20 M8 8h.01 M8 12h.01 M8 16h.01 M16 13h.01 M16 17h.01" },
  opportunities: { label: "Opportunities", icon: "M9 6h11 M9 12h11 M9 18h11 M4 6h.01 M4 12h.01 M4 18h.01" },
  insights: { label: "Insights", icon: "M5 20v-7 M12 20V4 M19 20v-11" },
  guide: { label: "How it works", icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 11v5 M12 8h.01" },
  settings: { label: "Settings", icon: "M4 7h10 M18 7h2 M4 17h2 M10 17h10 M16 5v4 M8 15v4" },
} as const;
type View = keyof typeof VIEWS;

/** Puts a short message in the middle of the page. */
const EMPTY = "flex min-h-[calc(100dvh-6.5rem)] flex-col items-center justify-center text-center";

function Icon({ d, className = "size-[18px]" }: { d: string; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

function NavGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="pb-3 pt-4">
      <h2 className="px-2.5 pb-2 text-white/55">{title}</h2>
      <ul>{children}</ul>
    </section>
  );
}

function NavItem({ active = false, onClick, children }: { active?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <li>
      <button
        onClick={onClick}
        aria-current={active ? "page" : undefined}
        className={`flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left font-medium text-white/65 transition-colors hover:text-white aria-[current=page]:bg-white/10 aria-[current=page]:text-white ${FOCUS}`}
      >
        {children}
      </button>
    </li>
  );
}

async function readSaved(id: string): Promise<ChatData> {
  const response = await fetch(`/api/chats/${id}`);
  if (!response.ok) throw new Error(`Opening a chat returned ${response.status}`);
  return response.json();
}

async function ask(text: string, chatId: string): Promise<ChatAnswer> {
  const response = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, chatId }) });
  if (!response.ok) throw new Error(`Asking returned ${response.status}`);
  return response.json();
}

export default function Dashboard({ name, email, saved, savedChats }: { name: string; email: string; saved: SearchResult[]; savedChats: ChatSummary[] }) {
  const [view, setView] = useState<View>("workspace");
  const [chats, setChats] = useState(savedChats);
  const [chatId, setChatId] = useState(() => crypto.randomUUID() as string);
  /** Chats used since the page loaded, so an answer always lands in the chat that asked for it. */
  const [loaded, setLoaded] = useState<Record<string, ChatData>>({});
  const [openingId, setOpeningId] = useState("");
  const [working, setWorking] = useState<string[]>([]);
  const [results, setResults] = useState(saved);
  /** The chat chosen in Opportunities or Insights. Empty means the open chat, or else the newest one with companies. */
  const [chosenId, setChosenId] = useState("");
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [chatNotice, setChatNotice] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLElement>(null);
  /** The chat the person asked for last. Slow replies check it before changing the page. */
  const wanted = useRef(chatId);
  /** Chats that got older messages on the server, so they are read again when opened. */
  const grown = useRef(new Set<string>());

  useLatestVersion(working.length > 0);

  const { messages } = loaded[chatId] ?? EMPTY_CHAT;
  const busy = working.includes(`send ${chatId}`);
  const update = (id: string, change: (old: ChatData) => Partial<ChatData>) =>
    setLoaded((all) => {
      const old = all[id] ?? EMPTY_CHAT;
      return { ...all, [id]: { ...old, ...change(old) } };
    });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        // Show the menu first (it is hidden on phones), so the box can take focus at once.
        flushSync(() => setMenuOpen(true));
        search.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function open(next: View) {
    setView(next);
    setMenuOpen(false);
    setQuery("");
    panel.current?.scrollTo({ top: 0 });
  }

  function showChat(id: string) {
    wanted.current = id;
    setChatId(id);
    setChosenId("");
    setChatNotice("");
    open("workspace");
  }

  /** Pressing Workspace inside a chat starts a new one. From another section it goes back to the current chat. */
  function openSection(next: View) {
    if (next === "workspace" && view === "workspace" && messages.length > 0) return showChat(crypto.randomUUID());
    open(next);
  }

  const load = useCallback(async (id: string) => {
    const chat = await readSaved(id);
    setLoaded((all) => (all[id] ? all : { ...all, [id]: chat }));
  }, []);

  async function reopen(id: string) {
    if (loaded[id] && (id === chatId || !grown.current.has(id))) return showChat(id);
    wanted.current = id;
    setOpeningId(id);
    setChatNotice("");
    try {
      const chat = await readSaved(id);
      if (wanted.current !== id) return;
      update(id, () => chat);
      grown.current.delete(id);
      showChat(id);
    } catch {
      if (wanted.current === id) setChatNotice("That chat couldn't be opened. Try again.");
    } finally {
      setOpeningId((old) => (old === id ? "" : old));
    }
  }

  async function remove(id: string) {
    if (working.some((w) => w.endsWith(id))) return setChatNotice("Wait for the answer, then delete this chat.");
    setChatNotice("");
    try {
      if (!(await deleteChat(id))) return setChatNotice("That chat couldn't be deleted. Refresh the page.");
      setChats((old) => old.filter((c) => c.id !== id));
      if (wanted.current === id) showChat(crypto.randomUUID());
    } catch (error) {
      setChatNotice(serverProblem(error));
    }
  }

  /** Moves a saved chat to the top of Recents. */
  function noteSaved(chat: ChatSummary | null) {
    if (chat) {
      // The server joins older chats with the same title into this one.
      const joined = (c: ChatSummary) => !c.plan && c.id !== chat.id && c.title === chat.title;
      if (chats.some(joined)) grown.current.add(chat.id);
      setChats((old) => [chat, ...old.filter((c) => c.id !== chat.id && !joined(c))]);
    } else setChatNotice("The last answer couldn't be saved.");
  }

  async function send(text: string) {
    const id = chatId;
    const job = `send ${id}`;
    const say = (message: ChatMessage) => update(id, (old) => ({ messages: [...old.messages, message] }));
    say({ from: "you", text });
    setWorking((old) => [...old, job]);
    setChatNotice("");
    try {
      const { message, chat } = await ask(text, id);
      const { result } = message;
      if (result) {
        setResults((old) => [result, ...old.filter((r) => r.key !== result.key)]);
        setChosenId("");
      }
      say(message);
      noteSaved(chat);
    } catch {
      say({ from: "bot", text: "I couldn't reach the server. Check your connection and try again." });
    } finally {
      setWorking((old) => old.filter((w) => w !== job));
    }
  }

  function showCompanies(result: SearchResult) {
    setResults((old) => [result, ...old.filter((r) => r.key !== result.key)]);
    open("companies");
  }

  const matches = (label: string) => label.toLowerCase().includes(query.trim().toLowerCase());
  const mainViews = (["guide", "workspace", "companies", "opportunities", "insights"] as const).filter((v) => matches(VIEWS[v].label));
  // Plans open from their company, so Recents lists only chats.
  const shownChats = chats.filter((c) => !c.plan && matches(c.title));

  const foundChats = chats.filter((c) => c.found);
  const source = [chosenId, chatId].map((id) => foundChats.find((c) => c.id === id)).find(Boolean) ?? foundChats[0];

  function openFirst(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    if (mainViews[0]) openSection(mainViews[0]);
    else if (shownChats[0]) reopen(shownChats[0].id);
  }

  const companies = allCompanies(results);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#111] font-inter text-sm md:flex-row">
        <aside className={`flex flex-col border-white/10 bg-[#1b1a18] px-2.5 md:w-64 md:shrink-0 md:border-r ${menuOpen ? "max-md:h-full" : ""}`}>
          <div className="flex items-center h-12 shrink-0 justify-between px-2.5">
            <button onClick={() => open("workspace")} aria-label="Cadrian, go to Workspace" className={FOCUS}>
              <Image src="/cadrian-logo.svg" alt="" width={946} height={258} unoptimized loading="eager" className="h-6 w-auto" />
            </button>
            <button onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen} aria-controls="menu" className={`rounded-lg px-3 py-2 md:hidden ${FOCUS}`}>
              {menuOpen ? "Close" : "Menu"}
            </button>
          </div>

          <div id="menu" className={`min-h-0 flex-1 flex-col ${menuOpen ? "flex" : "hidden md:flex"}`}>
            <form onSubmit={openFirst} role="search" className="relative mt-1 shrink-0">
              <Icon d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M16 16l4 4" className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-white/55" />
              <input
                ref={search}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search the menu"
                placeholder="Search"
                className="w-full rounded-lg border border-white/15 bg-transparent h-9 pl-9 pr-12 max-md:text-base placeholder:text-white/55 focus-visible:outline-2 focus-visible:outline-white"
              />
              <kbd className="pointer-events-none absolute right-2.5 top-2 font-inter text-xs leading-5 text-white/55 max-md:hidden">⌘ K</kbd>
            </form>

            {/* The sections stay at the top and only the chats scroll. On a very short screen everything scrolls together. */}
            <nav aria-label="Dashboard" className="-mx-2.5 flex min-h-0 flex-1 flex-col [@media(max-height:560px)]:block [@media(max-height:560px)]:overflow-y-auto">
              <div className="shrink-0 px-2.5">
              {mainViews.length > 0 && (
                <NavGroup title="Workflow">
                  {mainViews.map((v) => (
                    <NavItem key={v} active={view === v && !(v === "workspace" && chats.some((c) => c.id === chatId))} onClick={() => openSection(v)}>
                      <Icon d={VIEWS[v].icon} />
                      {VIEWS[v].label}
                      {v === "companies" && companies.length > 0 && <span className="ml-auto text-white/65">{companies.length}</span>}
                    </NavItem>
                  ))}
                </NavGroup>
              )}
              </div>
              <div data-chats className="min-h-0 flex-1 overflow-y-auto px-2.5">
              {shownChats.length > 0 && <RecentChats chats={shownChats} activeId={view === "workspace" ? chatId : ""} openingId={openingId} onOpen={reopen} onDelete={remove} />}
              <p role="status" className="px-2.5 py-2 text-white/80 empty:hidden">{chatNotice}</p>
              {!mainViews.length && !shownChats.length && <p className="px-3 py-4 text-white/70">Nothing found.</p>}
              </div>
            </nav>

            <AccountMenu name={name} email={email} companies={companies} onOpen={open} />
          </div>
        </aside>

        <main ref={panel} data-silent className={`relative min-w-0 flex-1 overflow-y-auto ${menuOpen ? "max-md:hidden" : ""}`}>
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-120 bg-linear-to-b from-[#92291f] via-[#4a1a1a] via-45% to-transparent" />
          <p className="relative flex h-12 items-center gap-2 border-b border-white/10 px-5 font-medium">
            <Icon d={VIEWS[view].icon} />
            {VIEWS[view].label}
          </p>
          <div className="relative mx-auto max-w-[1148px] px-5 pb-12 md:px-8">

            {view === "workspace" && <Chat key={chatId} name={name} messages={messages} busy={busy} onSend={send} onOpen={showCompanies} />}

            {view === "companies" && results.length > 0 && <Companies key={results[0].key} results={results} />}

            {view === "companies" && results.length === 0 && (
              <div className={EMPTY}>
                <h1 className="text-2xl font-medium tracking-[-0.02em]">No companies yet</h1>
                <p className="mt-2 text-white/75">Type a state or locality in Workspace. Its companies will appear here.</p>
                <button onClick={() => open("workspace")} className={`mt-5 h-9 rounded-[10px] bg-white px-4 font-medium text-stone-900 hover:bg-stone-200 ${FOCUS}`}>Go to Workspace</button>
              </div>
            )}

            {(view === "opportunities" || view === "insights") && (
              <ChatCompanies chats={foundChats} chat={source} data={source && loaded[source.id]} onChoose={setChosenId} onLoad={load} onStart={() => open("workspace")}>
                {(found, chat, menu) => view === "insights"
                  ? <Insights key={`${chat.id} ${found.length}`} chatId={chat.id} title={chat.title} companies={found} menu={menu} />
                  : <Opportunities key={chat.id} title={chat.title} companies={found} menu={menu} />}
              </ChatCompanies>
            )}

            {view === "settings" && <Settings name={name} email={email} companyCount={companies.length} onCleared={() => setResults([])} />}

            {view === "guide" && <Guide onOpen={openSection} />}

          </div>
        </main>
    </div>
  );
}
