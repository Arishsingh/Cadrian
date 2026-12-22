import Link from "next/link";

export default function Navbar() {
  return (
    <div className="reveal-fade absolute inset-x-0 top-0 z-10 bg-linear-to-b from-black/70 to-transparent pb-10" style={{ transitionDelay: "500ms" }}>
      <nav aria-label="Main" className="flex items-center justify-between px-6 py-5 text-white md:px-14 md:py-7">
        <span className="text-3xl tracking-[-0.065em]">Cadrian</span>
        <Link
          href="/login"
          className="rounded-full bg-white px-6 py-2.5 font-semibold text-stone-900 transition-colors hover:bg-stone-200 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          Log in
        </Link>
      </nav>
    </div>
  );
}
