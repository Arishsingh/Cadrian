"use client";

import { useState, type FormEvent } from "react";
import { serverProblem } from "@/lib/serverProblem";
import { changePassword, clearCompanies } from "@/lib/actions";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const FIELD = "mt-1.5 h-10 w-full rounded-[10px] border border-white/25 bg-[#0e0e0e] px-3 focus-visible:outline-2 focus-visible:outline-white max-md:text-base";
const CARD = "rounded-2xl border border-white/10 bg-[#1d1c1b] p-6";

type Props = { name: string; email: string; companyCount: number; onCleared: () => void };

export default function Settings({ name, email, companyCount, onCleared }: Props) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [passwordNote, setPasswordNote] = useState("");
  const [companyNote, setCompanyNote] = useState("");
  const [asking, setAsking] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setPasswordNote("");
    try {
      const result = await changePassword(current, next);
      setPasswordNote(result.ok ? "Password changed. Other devices are logged out." : result.message);
      if (result.ok) {
        setCurrent("");
        setNext("");
      }
    } catch (error) {
      setPasswordNote(serverProblem(error));
    } finally {
      setBusy(false);
    }
  }

  async function clear() {
    setAsking(false);
    try {
      const result = await clearCompanies();
      if (result.ok) onCleared();
      setCompanyNote(result.ok ? "Company list cleared." : result.message);
    } catch (error) {
      setCompanyNote(serverProblem(error));
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 pt-16">
      <h1 className="pb-2 text-2xl font-medium tracking-[-0.02em]">Settings</h1>
      <section className={CARD}>
        <h2 className="text-base font-medium">Account</h2>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2">
          <dt className="text-white/60">Name</dt><dd className="break-words">{name}</dd>
          <dt className="text-white/60">Email</dt><dd className="break-all">{email}</dd>
        </dl>
      </section>
      <form onSubmit={save} className={`scheme-dark ${CARD}`}>
        <h2 className="text-base font-medium">Change password</h2>
        <label className="mt-4 block">Current password
          <input type="password" required autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className={FIELD} />
        </label>
        <label className="mt-4 block">New password
          <input type="password" required minLength={8} autoComplete="new-password" placeholder="At least 8 characters" value={next} onChange={(e) => setNext(e.target.value)} className={`${FIELD} placeholder:text-white/55`} />
        </label>
        <button disabled={busy} className={`mt-5 h-9 rounded-[10px] bg-white px-4 font-medium text-stone-900 hover:bg-stone-200 disabled:opacity-60 ${FOCUS}`}>{busy ? "Saving…" : "Change password"}</button>
        <p role="status" className="mt-3 empty:hidden">{passwordNote}</p>
      </form>
      <section className={CARD}>
        <h2 className="text-base font-medium">Saved companies</h2>
        <p className="mt-1 text-white/75">{companyCount} in your list.</p>
        {companyCount > 0 && !asking && <button onClick={() => setAsking(true)} className={`mt-4 h-9 rounded-[10px] border border-white/25 px-4 font-medium hover:bg-white/10 ${FOCUS}`}>Clear list</button>}
        {asking && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="mr-2">Remove all {companyCount} companies from your list?</span>
            <button onClick={clear} className={`h-9 rounded-[10px] bg-white px-4 font-medium text-stone-900 hover:bg-stone-200 ${FOCUS}`}>Yes, clear</button>
            <button onClick={() => setAsking(false)} className={`h-9 rounded-[10px] border border-white/25 px-4 font-medium hover:bg-white/10 ${FOCUS}`}>Keep them</button>
          </div>
        )}
        <p role="status" className="mt-3 empty:hidden">{companyNote}</p>
      </section>
    </div>
  );
}
