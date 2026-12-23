import { useEffect, useRef } from "react";

const EVERY = 60_000;

/** Loads the page again when a newer version of the site is online, so a tab left open never shows an old one. It waits while the person is busy. */
export function useLatestVersion(busy: boolean) {
  const waiting = useRef(busy);
  useEffect(() => {
    waiting.current = busy;
  }, [busy]);

  useEffect(() => {
    const mine = process.env.APP_VERSION;
    if (mine === "local") return;
    async function check() {
      if (document.hidden || waiting.current) return;
      try {
        const response = await fetch("/api/version", { cache: "no-store" });
        const { version } = (await response.json()) as { version?: string };
        // The login form stays in the page, hidden, after logging in. Only boxes the person can see count.
        const typing = [...document.querySelectorAll("input")].some((i) => i.value && i.type !== "checkbox" && i.offsetParent !== null);
        // Each version is tried once, so the page can't keep reloading.
        if (!response.ok || !version || version === mine || typing || waiting.current || sessionStorage.getItem("updated-to") === version) return;
        sessionStorage.setItem("updated-to", version);
        window.location.reload();
      } catch {} // Offline. The next check tries again.
    }
    check();
    const timer = setInterval(check, EVERY);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    window.addEventListener("pageshow", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
    };
  }, []);
}
