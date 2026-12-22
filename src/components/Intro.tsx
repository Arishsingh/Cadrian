"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import Wordmark from "./Wordmark";

const IntroScene = dynamic(() => import("./IntroScene"), { ssr: false });

export default function Intro({ onDone }: { onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const slot = useRef<SVGRectElement>(null);
  const [play, setPlay] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const finish = useCallback(() => setLeaving(true), []);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const webgl = !!document.createElement("canvas").getContext("webgl2");
    const canPlay = !reduced && webgl;
    const begin = setTimeout(() => (canPlay ? setPlay(true) : onDone()), 0);
    // The site still opens if the animation stalls.
    const limit = setTimeout(onDone, 14000);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onDone();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(begin);
      clearTimeout(limit);
      window.removeEventListener("keydown", onKey);
    };
  }, [onDone]);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(onDone, 1050);
    return () => clearTimeout(timer);
  }, [leaving, onDone]);

  return (
    <div ref={root} className={`intro ${leaving ? "intro-leaving" : ""}`}>
      <div className="intro-flash" />
      <div className="intro-wordmark">
        <Wordmark slot={slot} />
      </div>
      <div className="absolute inset-0">{play && <IntroScene root={root} slot={slot} onFinish={finish} />}</div>
      <button onClick={onDone} className="absolute bottom-6 right-6 rounded-full bg-stone-800 px-5 py-2 text-sm font-medium text-white">
        Skip intro
      </button>
      {/* Covers everything in black; the hero then fades in from the same black. */}
      <div className="intro-black" />
    </div>
  );
}
