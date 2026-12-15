import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between px-6 py-5 sm:px-10">
        <span className="text-lg font-semibold tracking-tight text-ink">
          nomad<span className="text-accent">.</span>
        </span>
        <nav className="flex items-center gap-4">
          <Link href="/sign-in" className="text-sm font-medium text-ink-muted hover:text-ink">
            Sign in
          </Link>
          <Link href="/sign-up">
            <Button>Get started</Button>
          </Link>
        </nav>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-6 py-20 text-center">
        <p className="text-sm font-medium uppercase tracking-wide text-accent">
          AI advertising intelligence
        </p>
        <h1 className="mt-4 max-w-2xl text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
          Describe your business. Nomad builds and runs your Meta ads.
        </h1>
        <p className="mt-6 max-w-xl text-base text-ink-muted">
          Connect your own Meta ad account, tell Nomad who you want to reach, and review an
          AI-built campaign strategy before anything goes live. Your advertising budget is spent
          directly through Meta — Nomad never holds your ad funds.
        </p>
        <div className="mt-10 flex items-center gap-3">
          <Link href="/sign-up">
            <Button>Create your account</Button>
          </Link>
          <Link href="/sign-in">
            <Button variant="secondary">Sign in</Button>
          </Link>
        </div>
      </main>

      <footer className="border-t border-border px-6 py-6 text-center text-xs text-ink-muted">
        <p>A Chopute product</p>
        <nav aria-label="Legal" className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-2">
          <Link href="/privacy" className="hover:text-ink">Privacy Policy</Link>
          <Link href="/terms" className="hover:text-ink">Terms of Service</Link>
          <Link href="/data-deletion" className="hover:text-ink">Data Deletion</Link>
          <a href="mailto:chopute7@gmail.com" className="hover:text-ink">Contact</a>
        </nav>
      </footer>
    </div>
  );
}

