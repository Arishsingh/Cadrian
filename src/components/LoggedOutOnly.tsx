"use client";

import { useEffect } from "react";

/**
 * The browser's Back button can show an old copy of a page without asking the server.
 * This asks again, and returns a logged-in person to the dashboard.
 */
export default function LoggedOutOnly() {
  useEffect(() => {
    const check = async () => {
      try {
        const answer = await fetch("/login", { method: "HEAD", redirect: "manual", cache: "no-store" });
        if (answer.type === "opaqueredirect") window.location.replace("/dashboard");
      } catch {
        // Offline. The page can stay as it is.
      }
    };
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) check(); };
    check();
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);
  return null;
}
