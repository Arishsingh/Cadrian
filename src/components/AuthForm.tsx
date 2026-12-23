"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, useSyncExternalStore, type FormEvent } from "react";
import { serverProblem } from "@/lib/serverProblem";
import { signIn, signUp } from "@/lib/actions";

const FIELD =
  "mt-2 w-full rounded-lg border border-white/35 bg-white/5 px-4 py-3 placeholder:text-white/55 focus-visible:outline-2 focus-visible:outline-white";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

const noChanges = () => () => {};

const COPY = {
  login: { title: "Welcome back", intro: "Sign in to open your dashboard.", button: "Sign in", busy: "Signing in…" },
  register: { title: "Create your account", intro: "You'll sign in with your name and password.", button: "Create account", busy: "Creating account…" },
};

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [remember, setRemember] = useState(false);
  const [sending, setSending] = useState(false);
  /** True until the dashboard has opened, so the button can't be pressed twice. */
  const [opening, startOpening] = useTransition();
  const busy = sending || opening;
  const [notice, setNotice] = useState("");
  // False until the page can handle the form. Pressing the button earlier would only reload the page.
  const ready = useSyncExternalStore(noChanges, () => true, () => false);
  const registering = mode === "register";
  const copy = COPY[mode];

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setNotice("");
    setSending(true);
    try {
      const result = registering
        ? await signUp(name, email, password, remember)
        : await signIn(name, password, remember);
      if (result.ok) {
        setPassword("");
        startOpening(() => router.replace("/dashboard"));
      } else {
        setNotice(result.message);
      }
    } catch (error) {
      setNotice(serverProblem(error));
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} className="scheme-dark">
      <fieldset disabled={!ready} className="contents">
      <h1 className="text-4xl tracking-[-0.04em]">{copy.title}</h1>
      <p className="mt-2 text-white/70">{copy.intro}</p>

      <label htmlFor="name" className="mt-8 block font-medium">Name</label>
      <input id="name" required maxLength={80} autoComplete="username" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} className={FIELD} />

      {registering && (
        <>
          <label htmlFor="email" className="mt-5 block font-medium">Email</label>
          <input id="email" type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className={FIELD} />
        </>
      )}

      <label htmlFor="password" className="mt-5 block font-medium">Password</label>
      <div className="relative">
        <input
          id="password"
          type={visible ? "text" : "password"}
          required
          minLength={registering ? 8 : undefined}
          autoComplete={registering ? "new-password" : "current-password"}
          placeholder={registering ? "At least 8 characters" : "Your password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={`${FIELD} pr-20`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          className={`absolute bottom-0 right-0 rounded-lg px-4 py-3 text-white/70 hover:text-white ${FOCUS}`}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 accent-white" />
          Remember for 30 days
        </label>
        {!registering && (
          <button type="button" onClick={() => setNotice("Password reset isn't set up yet.")} className={`font-medium hover:underline ${FOCUS}`}>
            Forgot password
          </button>
        )}
      </div>

      <button type="submit" disabled={busy} className={`mt-8 w-full rounded-lg bg-white py-3.5 font-medium text-stone-900 transition-colors hover:bg-stone-200 ${busy ? "opacity-60" : ""} ${FOCUS}`}>
        {opening ? "Opening your dashboard…" : busy ? copy.busy : copy.button}
      </button>

      <p role="status" className="mt-4 min-h-6 text-center text-sm">{notice}</p>
      <p className="mt-1 text-center text-sm text-white/70">
        {registering ? "Already have an account? " : "New here? "}
        <Link href={registering ? "/login" : "/register"} className={`font-medium text-white hover:underline ${FOCUS}`}>
          {registering ? "Sign in" : "Create an account"}
        </Link>
      </p>
      <p className="mt-6 text-center text-sm text-white/60">Concept project. Not an official Cadrian website.</p>
      </fieldset>
    </form>
  );
}
