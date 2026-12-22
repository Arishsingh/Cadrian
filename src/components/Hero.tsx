import Image from "next/image";
import Link from "next/link";
import photo from "../../public/hero.jpg";
import Navbar from "./Navbar";

/** Content stays hidden until `show`, then fades in step by step. */
export default function Hero({ show }: { show: boolean }) {
  return (
    <header className={`${show ? "revealed" : ""} relative flex min-h-svh items-end overflow-hidden bg-black`}>
      <div className="reveal-fade absolute inset-0">
        {/* On phones the crop centres on one person instead of cutting two in half. */}
        <Image
          src={photo}
          alt="Four people concentrating on work at their computers"
          fill
          preload
          sizes="(max-aspect-ratio: 16/9) 178vh, 100vw"
          className="object-cover object-[33.5%_30%] md:object-[50%_30%]"
        />
        <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/35 via-45% to-transparent" />
      </div>
      <Navbar />
      <div className="relative w-full max-w-3xl px-6 pb-12 text-white md:px-14 md:pb-16">
        <h1 style={{ transitionDelay: "500ms" }} className="reveal font-display text-5xl leading-[0.86] tracking-[-0.04em] text-balance md:text-7xl">
          Find where AI can save time
        </h1>
        <p style={{ transitionDelay: "700ms" }} className="reveal mt-5 max-w-lg text-lg text-white/85">
          Describe how a business works. Get a ranked list of tasks to automate, with a human check on each one.
        </p>
        <div style={{ transitionDelay: "900ms" }} className="reveal mt-8">
          <Link
            href="/login"
            className="inline-flex items-center gap-3 rounded-full bg-white px-7 py-4 font-semibold text-stone-900 transition-colors hover:bg-stone-200 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            Find opportunities
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14 M13 6l6 6-6 6" />
            </svg>
          </Link>
        </div>
      </div>
    </header>
  );
}
