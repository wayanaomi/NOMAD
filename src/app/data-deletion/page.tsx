import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Data Deletion | NOMAD",
  description: "How to request deletion of your NOMAD account and associated personal data.",
};

export default function DataDeletionPage() {
  return (
    <main className="min-h-screen bg-paper px-6 py-12 text-ink sm:px-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="text-sm font-semibold">← nomad.</Link>
        <p className="mt-12 text-sm font-medium uppercase tracking-wide text-accent">Privacy controls</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">Data Deletion</h1>
        <p className="mt-3 text-sm text-ink-muted">Last updated: 15 December 2026</p>

        <div className="mt-8 space-y-8 text-sm leading-7 text-ink-muted">
          <section>
            <h2 className="text-lg font-semibold text-ink">Request deletion of your NOMAD account</h2>
            <p className="mt-3">
              You can request deletion of your NOMAD account and associated
              personal information by emailing our privacy contact:
            </p>
            <p className="mt-4">
              <a
                href="mailto:chopute7@gmail.com?subject=NOMAD%20Account%20and%20Data%20Deletion%20Request"
                className="inline-flex rounded-md bg-ink px-5 py-3 font-medium text-paper no-underline"
              >
                Email a deletion request
              </a>
            </p>
            <p className="mt-4">
              Send the request from the email address registered to your NOMAD
              account. Do not include your password, Meta access token or
              payment-card details. We may contact you to verify that you own
              the account before acting on the request.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ink">What happens next</h2>
            <ol className="mt-3 space-y-2">
              <li>1. We review your request and verify your identity.</li>
              <li>2. We check for active or in-progress advertising operations that need to be resolved safely.</li>
              <li>3. We identify account information and connected data that can be deleted.</li>
              <li>4. We delete or de-identify eligible information and explain any information that must be retained under applicable law.</li>
              <li>5. We respond to you about the outcome of your request.</li>
            </ol>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ink">Important: your Meta advertising campaigns</h2>
            <p className="mt-3">
              Deleting a NOMAD account does not automatically pause, stop or
              delete campaigns in Meta Ads Manager. Before requesting deletion,
              sign in to your Meta advertising account and review your campaigns,
              ad sets and advertisements. Pause or remove anything you no longer
              want running. You remain responsible for advertising activity and
              charges in your Meta account.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ink">Meta data and connected accounts</h2>
            <p className="mt-3">
              You can also remove NOMAD&apos;s access through your Meta account&apos;s
              business integrations or app settings. Removing that access is
              separate from deleting your NOMAD account. A request to delete
              information received from Meta can be sent to us using the email
              address above.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ink">Information we may need to retain</h2>
            <p className="mt-3">
              Some records, such as transaction evidence, security records or
              records required to establish or defend legal claims, may need to
              be retained where a lawful basis applies. We aim to limit retained
              information to what is necessary and protect it appropriately.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ink">Contact</h2>
            <p className="mt-3">
              Chopute handles privacy and deletion requests for NOMAD. Contact{" "}
              <a href="mailto:chopute7@gmail.com">chopute7@gmail.com</a>.
            </p>
          </section>
        </div>

        <footer className="mt-16 border-t border-border pt-6 text-sm text-ink-muted">
          <Link href="/privacy" className="mr-5 underline">Privacy</Link>
          <Link href="/terms" className="mr-5 underline">Terms</Link>
          <Link href="/" className="underline">Home</Link>
        </footer>
      </div>
    </main>
  );
}
