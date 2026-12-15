import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service | NOMAD",
  description: "Terms governing access to and use of the NOMAD advertising platform.",
};

const sections = [
  ["1. About these terms", "These Terms of Service govern your access to and use of NOMAD, an AI-assisted advertising platform operated by Chopute. By creating an account or using the service, you agree to these terms. If you do not agree, do not use NOMAD."],
  ["2. Eligibility and accounts", "You must be legally capable of entering into a binding agreement and authorized to act for any business or organization you connect. You are responsible for providing accurate information, keeping your credentials secure and all activity under your account. Do not share account access with people who are not authorized."],
  ["3. Workspaces and information", "You are responsible for the business information, product details, images, copy, customer information and other content you submit. You must have the rights and permissions needed to submit and use that content. Do not upload unlawful, misleading, infringing or unauthorized material."],
  ["4. AI-generated content", "NOMAD may generate campaign strategies, audience suggestions, advertising copy and other recommendations using AI. Outputs may be incomplete, inaccurate, unsuitable or inconsistent with advertising policies. You must independently review all AI-generated content and settings. AI output is not a guarantee of advertising performance, sales, leads or revenue."],
  ["5. Campaign approval and advertising spend", "You are responsible for reviewing and approving campaign settings before publication, including objectives, creative content, targeting, budget, schedule and destination. Campaign publication and management depend on the permissions and availability of the connected advertising platform. Your advertising spend is charged directly by Meta to your own Meta advertising account. NOMAD does not receive, hold or safeguard your advertising budget. You remain responsible for your Meta account, payment method, advertising charges and compliance with Meta's terms and policies."],
  ["6. Third-party services", "NOMAD may connect to services operated by third parties, including Meta, WhatsApp-related services and payment providers. Their services are governed by their own terms, policies, availability and decisions. We are not responsible for third-party platforms or changes they make to their APIs, permissions, products or policies."],
  ["7. Payments and transactions", "Where NOMAD offers paid features or checkout functionality, applicable prices and payment terms will be presented at the point of purchase. Payments may be processed by supported third-party providers. You must provide accurate payment information and comply with the provider's terms. Meta advertising spend is separate from any fee charged by NOMAD."],
  ["8. Acceptable use", "You must not use NOMAD to violate laws, infringe rights, distribute malicious code, deceive or defraud people, interfere with the service, access another user's workspace without authorization, evade platform restrictions or create advertisements prohibited by applicable law or platform policy."],
  ["9. Availability and changes", "We may modify, suspend or discontinue features, integrations or parts of the service. Third-party outages, API changes, account restrictions and permission changes may affect functionality. We will take reasonable steps to maintain the service, but uninterrupted availability is not guaranteed."],
  ["10. Intellectual property", "You retain rights you hold in content you submit. You grant Chopute the limited rights reasonably necessary to host, process and use that content to provide and secure NOMAD. NOMAD's software, branding and service materials are owned by Chopute or its licensors and may not be copied or exploited without permission, except as permitted by law."],
  ["11. Suspension and termination", "We may restrict or suspend access where reasonably necessary to protect users, comply with law, investigate misuse or address a security risk. You may stop using NOMAD and request account deletion as described on our Data Deletion page. Removing your NOMAD account does not automatically pause or delete campaigns in your Meta account. You must manage those campaigns directly through Meta."],
  ["12. Disclaimers and liability", "To the extent permitted by applicable law, NOMAD is provided on an as-available basis. We do not guarantee advertising results, platform approval, uninterrupted operation or the accuracy of AI-generated recommendations. Nothing in these terms excludes liability that cannot lawfully be excluded or limits rights that applicable law does not permit us to limit."],
  ["13. Changes to these terms", "We may update these terms as the service develops or legal requirements change. The latest version will be published on this page. Continued use after an update takes effect constitutes acceptance where permitted by law."],
  ["14. Governing law and contact", "These terms are intended to operate subject to applicable laws of the Federal Republic of Nigeria. Any dispute will be handled in accordance with applicable law and the jurisdiction of a competent court. For questions, contact chopute7@gmail.com."],
];

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-paper px-6 py-12 text-ink sm:px-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="text-sm font-semibold">← nomad.</Link>
        <p className="mt-12 text-sm font-medium uppercase tracking-wide text-accent">Legal</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">Terms of Service</h1>
        <p className="mt-3 text-sm text-ink-muted">Last updated: 15 December 2026</p>
        <p className="mt-6 text-sm leading-7 text-ink-muted">
          These terms explain the responsibilities that apply when using
          NOMAD. Please also read our{" "}
          <Link href="/privacy" className="text-accent underline">Privacy Policy</Link>.
        </p>
        <div className="mt-10 space-y-9">
          {sections.map(([title, body]) => (
            <section key={title}>
              <h2 className="text-lg font-semibold">{title}</h2>
              <p className="mt-3 text-sm leading-7 text-ink-muted">{body}</p>
            </section>
          ))}
        </div>
        <footer className="mt-16 border-t border-border pt-6 text-sm text-ink-muted">
          <Link href="/privacy" className="mr-5 underline">Privacy</Link>
          <Link href="/data-deletion" className="mr-5 underline">Data deletion</Link>
          <a href="mailto:chopute7@gmail.com" className="underline">Contact</a>
        </footer>
      </div>
    </main>
  );
}
