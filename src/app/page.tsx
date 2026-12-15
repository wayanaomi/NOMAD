import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="nomad-home flex min-h-screen flex-col overflow-hidden">
      <header className="relative z-10 flex items-center justify-between px-6 py-6 sm:px-12 lg:px-20">
        <Link
          href="/"
          aria-label="Nomad home"
          className="text-2xl font-bold tracking-tight text-ink"
        >
          nomad<span className="text-accent">.</span>
        </Link>

        <nav className="flex items-center gap-5 sm:gap-8">
          <Link
            href="/sign-in"
            className="text-sm font-semibold text-ink transition-colors hover:text-accent"
          >
            Sign in
          </Link>
          <Link href="/sign-up">
            <Button variant="accent" className="rounded-full px-6 py-3 shadow-sm">
              Get started
            </Button>
          </Link>
        </nav>
      </header>

      <main className="flex flex-1 flex-col">
        <section className="relative mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-center px-6 pb-12 pt-16 sm:px-12 sm:pt-20 lg:px-20 lg:pb-20 lg:pt-24">
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <div className="nomad-glow absolute -right-40 top-0 h-[520px] w-[520px] rounded-full" />
            <svg
              className="nomad-flow absolute left-[-5%] top-[22%] hidden h-[340px] w-[110%] lg:block"
              viewBox="0 0 1000 300"
              fill="none"
              preserveAspectRatio="none"
            >
              <path
                d="M0 220 C180 210 250 150 410 165 S700 125 1000 10"
                stroke="currentColor"
                strokeWidth="1.2"
              />
              <path
                d="M0 185 C170 245 300 105 470 145 S760 205 1000 65"
                stroke="currentColor"
                strokeWidth="1.1"
              />
              <path
                d="M0 265 C190 175 310 225 500 195 S790 85 1000 115"
                stroke="currentColor"
                strokeWidth="1"
              />
              <path
                d="M0 245 C180 230 280 180 440 185 S730 145 1000 45"
                stroke="currentColor"
                strokeWidth="0.8"
                opacity="0.45"
              />
            </svg>
            <span className="nomad-star absolute left-[12%] top-[28%]" />
            <span className="nomad-star absolute left-[37%] top-[18%]" />
            <span className="nomad-star absolute left-[58%] top-[42%]" />
            <span className="nomad-star absolute right-[12%] top-[25%]" />
            <span className="nomad-star absolute right-[29%] top-[62%]" />
            <span className="nomad-star absolute left-[7%] top-[72%]" />
          </div>

          <div className="relative z-10 grid items-center gap-12 lg:grid-cols-[1.35fr_0.65fr] lg:gap-8">
            <div>

              <h1 className="max-w-4xl text-[clamp(3.25rem,8vw,7.5rem)] font-extrabold uppercase leading-[0.88] tracking-[-0.065em] text-ink">
                Advertising
                <span className="block text-accent">that moves</span>
                <span className="block">your business.</span>
              </h1>
            </div>

            <div className="relative max-w-md lg:ml-auto lg:pt-20">
              <p className="text-2xl font-extrabold uppercase leading-tight tracking-tight text-ink sm:text-3xl lg:text-right">
                Reach the right customers at{" "}
                <span className="text-accent">every stage</span> of the buying cycle.
              </p>
              <p className="mt-5 text-sm leading-7 text-ink-muted lg:text-right">
                Connect your Meta ad account, define your audience, and review
                an AI-built campaign strategy before anything goes live.
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-14 flex justify-center lg:mt-20">
            <Link href="/sign-up">
              <Button variant="accent" className="min-w-52 rounded-full px-9 py-4 text-sm font-bold uppercase tracking-wide shadow-[0_8px_24px_rgba(234,78,27,0.22)] transition-transform hover:-translate-y-0.5">
                Create your account
              </Button>
            </Link>
          </div>

          <div className="relative z-10 mx-auto mt-16 max-w-5xl text-center sm:mt-20">
            <p className="text-base leading-7 text-ink-muted sm:text-lg">
              Your business deserves more than guesswork. Nomad helps you
              build smarter Meta advertising campaigns while keeping your
              advertising budget directly under your control.
            </p>
            <p className="mt-3 text-xs leading-6 text-ink-muted">
              Your advertising budget is spent directly through Meta. Nomad
              never holds your ad funds.
            </p>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-border px-6 py-7 sm:px-12 lg:px-20">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-5 text-center sm:flex-row sm:text-left">
          <p className="text-xs font-medium text-ink-muted">
            A Chopute product
          </p>
          <nav
            aria-label="Legal"
            className="flex flex-wrap justify-center gap-x-6 gap-y-3 text-xs text-ink-muted"
          >
            <Link href="/privacy" className="transition-colors hover:text-accent">
              Privacy Policy
            </Link>
            <Link href="/terms" className="transition-colors hover:text-accent">
              Terms of Service
            </Link>
            <Link href="/data-deletion" className="transition-colors hover:text-accent">
              Data Deletion
            </Link>
            <a href="mailto:chopute7@gmail.com" className="transition-colors hover:text-accent">
              Contact
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
