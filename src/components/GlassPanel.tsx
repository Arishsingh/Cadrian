"use client";

import dynamic from "next/dynamic";

const GlassScene = dynamic(() => import("./GlassScene"), { ssr: false });

/** Decorative. The CSS gradient shows while WebGL loads, or if it is unavailable. */
export default function GlassPanel() {
  return (
    <div
      aria-hidden="true"
      className="relative hidden overflow-hidden bg-[linear-gradient(160deg,#5e3310,#94341f_45%,#6d4d78_70%,#5c4a2a)] md:block"
    >
      <div className="absolute inset-0">
        <GlassScene />
      </div>
    </div>
  );
}
