"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { ChatData, ChatSummary } from "@/lib/chatTypes";
import { allCompanies, type Company } from "@/lib/companies";
import { FOCUS, SELECT, siteName } from "./Companies";

const EMPTY = "flex min-h-[calc(100dvh-6.5rem)] flex-col items-center justify-center text-center";
const BUTTON = `mt-5 h-9 rounded-[10px] bg-white px-4 font-medium text-stone-900 hover:bg-stone-200 ${FOCUS}`;

/** A company with several places in one chat, such as a chain of shops, appears once. */
export type ChatCompany = Company & { branches: number };

function oncePerCompany(companies: Company[]): ChatCompany[] {
  const found = new Map<string, ChatCompany>();
  for (const c of companies) {
    const key = `${c.name.toLowerCase()} ${c.website ? siteName(c.website) : c.id}`;
    const same = found.get(key);
    if (same) same.branches++;
    else found.set(key, { ...c, branches: 1 });
  }
  return [...found.values()];
}

type Props = {
  /** The chats that found companies, newest first. */
  chats: ChatSummary[];
  chat?: ChatSummary;
  data?: ChatData;
  onChoose: (id: string) => void;
  onLoad: (id: string) => Promise<void>;
  onStart: () => void;
  children: (companies: ChatCompany[], chat: ChatSummary, menu: ReactNode) => ReactNode;
};

/** Gives a section the companies of one chat, with a menu to choose the chat. It stays empty until a chat has found some. */
export default function ChatCompanies({ chats, chat, data, onChoose, onLoad, onStart, children }: Props) {
  const [failedId, setFailedId] = useState("");
  const missing = chat && !data ? chat.id : "";

  const companies = useMemo(() => oncePerCompany(allCompanies((data?.messages ?? []).flatMap((m) => m.result ?? []).reverse())), [data]);

  useEffect(() => {
    if (missing && failedId !== missing) onLoad(missing).catch(() => setFailedId(missing));
  }, [missing, failedId, onLoad]);

  if (!chat) {
    return (
      <div className={EMPTY}>
        <h1 className="text-2xl font-medium tracking-[-0.02em]">Nothing here yet</h1>
        <p className="mt-2 max-w-md text-white/75">Ask for companies in a place first, such as “companies in Mumbai”. The companies from that chat will appear here.</p>
        <button onClick={onStart} className={BUTTON}>Go to Workspace</button>
      </div>
    );
  }
  const menu = (
    <select aria-label="Chat" value={chat.id} onChange={(e) => onChoose(e.target.value)} className={`${SELECT} max-w-72`}>
      {chats.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
    </select>
  );
  if (data) return children(companies, chat, menu);
  return (
    <div className="pt-16">
      <h1 className="text-2xl font-medium tracking-[-0.02em]">{chat.title}</h1>
      <div className="mt-6">{menu}</div>
      {failedId === chat.id ? (
        <>
          <p role="status" className="mt-6 text-white/75">This chat couldn’t be opened.</p>
          <button onClick={() => setFailedId("")} className={BUTTON}>Try again</button>
        </>
      ) : <p role="status" className="mt-6 text-white/75">Opening the chat…</p>}
    </div>
  );
}
