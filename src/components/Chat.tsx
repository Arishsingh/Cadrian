"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import type { ChatMessage } from "@/lib/chatTypes";
import { countByKind, KINDS, type SearchResult } from "@/lib/companies";
import DownloadSheet from "./DownloadSheet";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const TRY = ["Karnataka", "Koramangala, Bangalore", "Hotels in Shoreditch, London"];

const TYPES = ["Hotels", "Dentists", "Clinics", "Restaurants", "Estate agents", "Insurance offices", "Schools", "Supermarkets"];

/** The parts of the browser's speech recognition used here. TypeScript has no built-in type for it. */
type Speech = {
  lang: string;
  onresult: (e: { results: { 0: { 0: { transcript: string } } } }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
};
type SpeechWindow = { SpeechRecognition?: new () => Speech; webkitSpeechRecognition?: new () => Speech };
const speechClass = () => (window as SpeechWindow).SpeechRecognition ?? (window as SpeechWindow).webkitSpeechRecognition;
const GLIDE = "cubic-bezier(0.22, 1, 0.36, 1)"; // Starts quickly, then settles softly.

/** Leaves a copy of something in place while it fades, because the page removes the real one at once. */
function fadeAway(element: HTMLElement, parent: HTMLElement) {
  const { top, left, width } = element.getBoundingClientRect();
  const copy = element.cloneNode(true) as HTMLElement;
  copy.inert = true;
  copy.ariaHidden = "true";
  Object.assign(copy.style, { position: "fixed", top: `${top}px`, left: `${left}px`, width: `${width}px`, margin: "0", pointerEvents: "none" });
  parent.append(copy);
  copy.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(-16px)", filter: "blur(6px)" }], { duration: 380, easing: "ease-out", fill: "forwards" }).finished.finally(() => copy.remove());
}

const noChanges = () => () => {};

function Icon({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

/** Three dots for quick answers. "Listing…" appears only when an answer takes a while. */
function Waiting() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 2000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div data-waiting className="message-in flex h-12 w-fit items-center gap-1.5 rounded-2xl border border-white/10 bg-[#1d1c1b] px-4 text-white/75">
      {slow ? "Listing…" : (
        <>
          <span className="sr-only">Writing an answer</span>
          {[0, 160, 320].map((delay) => <span key={delay} aria-hidden="true" className="waiting-dot size-1.5 rounded-full bg-white/80" style={{ animationDelay: `${delay}ms` }} />)}
        </>
      )}
    </div>
  );
}

type Props = { name: string; messages: ChatMessage[]; busy: boolean; onSend: (text: string) => void; onOpen: (result: SearchResult) => void };

export default function Chat({ name, messages, busy, onSend, onOpen }: Props) {
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState("");
  const canSpeak = useSyncExternalStore(noChanges, () => Boolean(speechClass()), () => false);
  const input = useRef<HTMLInputElement>(null);
  const speech = useRef<Speech | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const started = messages.length > 0;
  const page = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const intro = useRef<HTMLDivElement>(null);
  const suggestions = useRef<HTMLDivElement>(null);
  /** Where the bar was when the first message was sent. */
  const barTop = useRef<number | null>(null);
  /** Messages that were already here when the chat opened don't animate. */
  const [older] = useState(messages.length);

  // Before the browser paints, so nothing jumps. Scrolling comes first because it changes where the bar ends up.
  useLayoutEffect(() => {
    if (!started) return;
    end.current?.scrollIntoView({ block: "end" });
    if (barTop.current === null || !form.current) return;
    const distance = barTop.current - form.current.getBoundingClientRect().top;
    barTop.current = null;
    form.current.animate([{ transform: `translateY(${distance}px)` }, { transform: "none" }], { duration: 850, easing: GLIDE });
  }, [messages, busy, started]);

  function start(message: string) {
    if (!started && page.current && form.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      barTop.current = form.current.getBoundingClientRect().top;
      for (const part of [intro.current, suggestions.current]) if (part) fadeAway(part, page.current);
    }
    onSend(message);
  }

  useEffect(() => () => speech.current?.stop(), []);

  function pickType(type: string) {
    setText((old) => `${type} in ${old.replace(/^.*?\bin\s+/i, "")}`);
    input.current?.focus();
  }

  function speak() {
    if (listening) return speech.current?.stop();
    const Recognition = speechClass();
    if (!Recognition) return;
    const s = new Recognition();
    s.lang = navigator.language;
    s.onresult = (e) => setText(e.results[0][0].transcript);
    s.onerror = (e) =>
      setNotice(e.error === "not-allowed" ? "Allow the microphone in your browser to speak a location." : "I didn't catch that. Try again, or type it.");
    s.onend = () => {
      setListening(false);
      input.current?.focus();
    };
    speech.current = s;
    setNotice("");
    setListening(true);
    s.start();
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    start(text.trim());
    setText("");
    setNotice("");
  }

  return (
    <div ref={page} className={`mx-auto flex min-h-[calc(100dvh-6.5rem)] max-w-2xl flex-col ${started ? "pt-10" : "justify-center"}`}>
      {!started && (
        <div ref={intro} className="text-center">
          <p className="text-base text-white/75">Hi, {name}</p>
          <h1 className="mt-1 text-2xl font-medium tracking-[-0.02em] md:text-[28px]">Which location’s company data do you want?</h1>
        </div>
      )}
      {started && <h1 className="sr-only">Find companies</h1>}

      <div role="log" aria-label="Chat" className={started ? "flex-1 space-y-4" : ""}>
        {messages.map((m, i) =>
          m.from === "you" ? (
            <p key={i} className={`${i >= older ? "message-in" : ""} ml-auto w-fit max-w-[85%] rounded-2xl bg-white px-4 py-2.5 text-stone-900`}>{m.text}</p>
          ) : (
            <div key={i} className={`${i >= older ? "message-in" : ""} w-fit max-w-[85%] rounded-2xl border border-white/10 bg-[#1d1c1b] px-4 py-3 leading-relaxed`}>
              <p>{m.text}</p>
              {m.result && m.result.companies.length > 0 && (
                <>
                  <dl className="mt-3 grid grid-cols-[auto_auto] justify-start gap-x-8 gap-y-1">
                    {countByKind(m.result.companies).map(([kind, count]) => (
                      <div key={kind} className="contents">
                        <dt className="text-white/70">{KINDS[kind].label}</dt>
                        <dd className="text-right font-medium">{count}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button onClick={() => m.result && onOpen(m.result)} className={`h-9 rounded-[10px] bg-white px-4 font-medium text-stone-900 hover:bg-stone-200 ${FOCUS}`}>See companies</button>
                    <DownloadSheet companies={m.result.companies} label={m.result.label} />
                  </div>
                </>
              )}
            </div>
          ),
        )}
        {busy && <Waiting />}
      </div>

      <form ref={form} onSubmit={submit} className={started ? "sticky bottom-4 mt-6" : "mt-8"}>
        <div className="flex h-14 items-center gap-1 rounded-full border border-white/10 bg-[#242322] px-2 shadow-lg shadow-black/30 focus-within:border-white/35">
          <span className="relative grid size-10 shrink-0 place-items-center rounded-full focus-within:outline-2 focus-within:outline-white hover:bg-white/10">
            <Icon d="M12 5v14 M5 12h14" />
            {/* A real menu laid over the icon, so it works with a keyboard and on phones. */}
            <select value="" onChange={(e) => pickType(e.target.value)} aria-label="Choose a business type" title="Choose a business type" className="scheme-dark absolute inset-0 cursor-pointer opacity-0">
              <option value="" disabled>Business type</option>
              {TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </span>
          <input
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={200}
            aria-label="Location"
            type="search"
            name="search"
            autoComplete="off"
            placeholder={listening ? "Listening…" : "Type a state or locality"}
            className="chat-box h-full min-w-0 flex-1 appearance-none bg-transparent px-2 text-base outline-none placeholder:text-white/55"
          />
          {canSpeak && (
            <button type="button" onClick={speak} aria-pressed={listening} aria-label="Speak a location" title="Speak a location" className={`grid size-10 shrink-0 place-items-center rounded-full hover:bg-white/10 aria-pressed:bg-white aria-pressed:text-stone-900 ${FOCUS}`}>
              <Icon d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z M6 11a6 6 0 0 0 12 0 M12 17v4" />
            </button>
          )}
          <button disabled={busy || !text.trim()} aria-label="Find companies" title="Find companies" className={`grid size-10 shrink-0 place-items-center rounded-full bg-[#b5382b] transition-colors hover:bg-[#c94636] disabled:bg-white/10 disabled:text-white/50 ${FOCUS}`}>
            <Icon d="M12 19V5 M6 11l6-6 6 6" />
          </button>
        </div>
        <p role="status" className={notice ? "mt-3 text-center text-white/80" : "sr-only"}>{notice}</p>
        {!started && (
          <div ref={suggestions} className="mt-4 flex flex-wrap justify-center gap-1">
            {TRY.map((t) => (
              <button key={t} type="button" onClick={() => start(t)} className={`h-9 rounded-full px-4 font-medium text-white/70 hover:bg-white/10 hover:text-white ${FOCUS}`}>{t}</button>
            ))}
          </div>
        )}
      </form>
      <div ref={end} className="h-px" />
    </div>
  );
}
