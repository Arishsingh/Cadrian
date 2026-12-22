"use client";

import { useCallback, useState } from "react";
import Hero from "./Hero";
import Intro from "./Intro";
import LoggedOutOnly from "./LoggedOutOnly";

export default function Experience() {
  const [introOpen, setIntroOpen] = useState(true);
  const closeIntro = useCallback(() => setIntroOpen(false), []);
  return (
    <>
      <LoggedOutOnly />
      <div inert={introOpen} className={introOpen ? "h-screen overflow-hidden" : ""}>
        <Hero show={!introOpen} />
      </div>
      {introOpen && <Intro onDone={closeIntro} />}
    </>
  );
}
