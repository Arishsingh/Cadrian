"use client";

import { useState } from "react";
import type { ChatSummary } from "@/lib/chatTypes";

const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white";
const SMALL = `rounded-md px-2 py-1 font-medium hover:bg-white/10 ${FOCUS}`;

const ROW = `block h-9 w-full truncate rounded-lg pl-2.5 pr-9 text-left text-white/65 transition-colors hover:text-white aria-[current=true]:bg-white/10 aria-[current=true]:text-white aria-busy:opacity-50 ${FOCUS}`;

type Props = { chats: ChatSummary[]; activeId: string; openingId: string; onOpen: (id: string) => void; onDelete: (id: string) => void };

export default function RecentChats({ chats, activeId, openingId, onOpen, onDelete }: Props) {
  const [shown, setShown] = useState(true);
  const [asking, setAsking] = useState("");

  return (
    <section className="pb-3 pt-4">
      <h2>
        <button onClick={() => setShown((v) => !v)} aria-expanded={shown} className={`flex items-center gap-1.5 rounded-md px-2.5 pb-2 text-white/55 hover:text-white ${FOCUS}`}>
          Recents
          <svg aria-hidden="true" viewBox="0 0 24 24" className={`size-3.5 ${shown ? "" : "-rotate-90"}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </h2>
      {shown && (
        <ul>
          {chats.map(({ id, title }) =>
            asking === id ? (
              <li key={id} className="flex h-9 items-center gap-1 rounded-lg bg-white/10 pl-2.5 pr-1">
                <span className="mr-auto">Delete chat?</span>
                <button autoFocus onClick={() => { setAsking(""); onDelete(id); }} className={SMALL}>Yes</button>
                <button onClick={() => setAsking("")} className={SMALL}>No</button>
              </li>
            ) : (
              <li key={id} className="group relative">
                <button onClick={() => onOpen(id)} title={title} aria-current={id === activeId ? "true" : undefined} aria-busy={id === openingId} className={ROW}>{title}</button>
                <button
                  onClick={() => setAsking(id)}
                  aria-label={`Delete chat ${title}`}
                  title="Delete chat"
                  className={`absolute right-1 top-1 grid size-7 place-items-center rounded-md text-white/60 hover:bg-white/10 hover:text-white focus-visible:opacity-100 group-hover:opacity-100 md:opacity-0 ${FOCUS}`}
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13" />
                  </svg>
                </button>
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  );
}
