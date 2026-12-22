"use client";

import { useEffect, useState } from "react";

const TRIES = 2;
/** Kept outside the component, because each new try starts it again. */
let tries = 0;
let lastTry = 0;

/** Shown when a page can't load, most often because the database paused. It tries again by itself before asking the person. */
export default function PageError({ retry }: { error: unknown; retry: () => void }) {
  const [waiting, setWaiting] = useState(true);

  useEffect(() => {
    if (Date.now() - lastTry > 60_000) tries = 0;
    const again = tries < TRIES;
    const timer = setTimeout(() => {
      if (!again) return setWaiting(false);
      tries++;
      lastTry = Date.now();
      retry();
    }, again ? 1000 : 0);
    return () => clearTimeout(timer);
  }, [retry]);

  return (
    <main className="grid min-h-svh place-content-center justify-items-center bg-[#111] p-6 text-center font-inter text-sm text-white">
      {waiting ? (
        <p role="status" className="text-white/75">Connecting again…</p>
      ) : (
        <>
          <h1 className="text-2xl font-medium tracking-[-0.02em]">This page couldn’t load</h1>
          <p className="mt-2 text-white/75">The database isn’t answering right now. Your chats and plans are safe.</p>
          <button onClick={() => window.location.reload()} className="mt-5 h-9 rounded-[10px] bg-white px-4 font-medium text-stone-900 hover:bg-stone-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Try again</button>
        </>
      )}
    </main>
  );
}
