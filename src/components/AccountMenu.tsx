"use client";

import { useEffect, useRef, useState } from "react";
import { signOut } from "@/lib/actions";
import type { Company } from "@/lib/companies";
import { downloadSheet } from "@/lib/companySheet";

const ITEM =
  "flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left font-medium hover:bg-white/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white disabled:opacity-50 disabled:hover:bg-transparent";

function Icon({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

type Props = { name: string; email: string; companies: Company[]; onOpen: (view: "settings" | "guide") => void };

export default function AccountMenu({ name, email, companies, onOpen }: Props) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPress = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onPress);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPress);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function go(view: "settings" | "guide") {
    setOpen(false);
    onOpen(view);
  }

  return (
    <div ref={box} className="relative mt-auto shrink-0 border-t border-white/10 py-2">
      {open && (
        <div id="account-menu" className="absolute inset-x-0 bottom-full mb-1 rounded-xl border border-white/15 bg-[#2b2a28] p-1.5 shadow-xl shadow-black/40">
          <p className="truncate px-2.5 py-2 text-white/65">{email}</p>
          <button className={ITEM} onClick={() => go("settings")}>
            <Icon d="M4 7h10 M18 7h2 M4 17h2 M10 17h10 M16 5v4 M8 15v4" />Settings
          </button>
          <button className={ITEM} onClick={() => go("guide")}>
            <Icon d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7 M12 16.5h.01" />Help
          </button>
          <button
            className={ITEM}
            disabled={companies.length === 0}
            onClick={() => {
              setFailed(false);
              downloadSheet(companies, "All locations").then(() => setOpen(false), () => setFailed(true));
            }}
          >
            <Icon d="M12 4v11 M7 11l5 5 5-5 M5 20h14" />{failed ? "Download failed" : "Download all companies"}
          </button>
          <a className={ITEM} href="https://www.cadrian.com" target="_blank" rel="noreferrer" onClick={() => setOpen(false)}>
            <Icon d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M3 12h18 M12 3c5 5.5 5 12.5 0 18 M12 3c-5 5.5-5 12.5 0 18" />Cadrian website
          </a>
          <form action={signOut} className="mt-1.5 border-t border-white/10 pt-1.5">
            <button className={ITEM}><Icon d="M10 4H5v16h5 M9 12h11 M16 8l4 4-4 4" />Log out</button>
          </form>
        </div>
      )}
      <button ref={trigger} onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="account-menu" aria-label={`Account menu for ${name}`} className={`${ITEM} h-11 aria-expanded:bg-white/10`}>
        <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-[#b5382b] text-xs uppercase">{name[0]}</span>
        <span className="min-w-0 flex-1 truncate">{name}</span>
        <Icon d={open ? "M7 10l5 5 5-5" : "M7 14l5-5 5 5"} />
      </button>
    </div>
  );
}
