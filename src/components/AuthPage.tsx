import Link from "next/link";
import AuthForm from "./AuthForm";
import GlassPanel from "./GlassPanel";
import LoggedOutOnly from "./LoggedOutOnly";

/** Shared layout for the login and registration pages. */
export default function AuthPage({ mode }: { mode: "login" | "register" }) {
  return (
    <main className="grid min-h-svh bg-black text-white md:grid-cols-2">
      <LoggedOutOnly />
      <div className="flex flex-col px-6 py-5 md:px-14 md:py-7">
        <nav aria-label="Main" className="flex items-center justify-between">
          <Link href="/" className="text-3xl tracking-[-0.065em]">Cadrian</Link>
          <Link href="/" className="flex items-center gap-2 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5 M11 6l-6 6 6 6" />
            </svg>
            Back
          </Link>
        </nav>
        <div className="mx-auto my-auto w-full max-w-sm py-10">
          <AuthForm mode={mode} />
        </div>
      </div>
      <GlassPanel />
    </main>
  );
}
