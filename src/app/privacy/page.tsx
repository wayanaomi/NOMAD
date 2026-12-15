import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | NOMAD",
  description: "How Chopute collects, uses, protects and retains personal data through NOMAD.",
};

const sections = [
  {
    title: "1. Who we are",
    body: (
      <>
        <p>
          NOMAD is an AI-powered advertising platform operated by Chopute
          (&quot;Chopute&quot;, &quot;we&quot;, &quot;us&quot; or &quot;our&quot;). This policy explains how we handle
          personal data when you use NOMAD, our website and related services.
        </p>
        <p>
          For privacy, data-protection and deletion requests, contact{" "}
          <a href="mailto:chopute7@gmail.com">chopute7@gmail.com</a>.
        </p>
      </>
    ),
  },
  {
    title: "2. Information we may collect",
    body: (
      <>
        <p>Depending on the features you use, information may include:</p>
        <ul>
          <li><strong>Account information:</strong> name, email address, password hash and email-verification status.</li>
          <li><strong>Workspace and business information:</strong> business profiles, products, descriptions, prices and product information you submit.</li>
          <li><strong>Advertising information:</strong> campaign objectives, budgets, audience settings, ad copy, creative assets, campaign identifiers and performance information retrieved from Meta.</li>
          <li><strong>Connected-account information:</strong> information made available when you connect a Meta account, including Meta account identifiers, accessible advertising-account details, permissions and access-token information.</li>
          <li><strong>Customer communications:</strong> WhatsApp conversation details and message content processed through features you configure.</li>
          <li><strong>Payment and transaction information:</strong> transaction references, amounts, currencies, payment status and related checkout information. Payment processing is handled by the applicable payment provider.</li>
          <li><strong>Technical and security information:</strong> authentication tokens, security and audit events, timestamps and information needed to operate and protect the service.</li>
          <li><strong>AI inputs and outputs:</strong> business descriptions, instructions and other content you submit for AI-assisted recommendations, strategies and advertising content.</li>
        </ul>
        <p>
          We do not ask users to provide their Meta passwords to NOMAD. Connected
          account access is handled through Meta&apos;s authorization process.
        </p>
      </>
    ),
  },
  {
    title: "3. How we use information",
    body: (
      <>
        <p>We use information as necessary to:</p>
        <ul>
          <li>Create and secure accounts and workspaces.</li>
          <li>Provide business, product, campaign and workspace functionality.</li>
          <li>Generate AI-assisted campaign strategies, recommendations and content.</li>
          <li>Connect to Meta and, where configured, retrieve advertising-account information and perform actions you authorize.</li>
          <li>Support messaging and customer-conversation features you configure.</li>
          <li>Process and reconcile checkout transactions through supported payment providers.</li>
          <li>Provide customer support, maintain service reliability and investigate security incidents.</li>
          <li>Meet applicable legal obligations and protect our rights and users.</li>
        </ul>
      </>
    ),
  },
  {
    title: "4. Meta, WhatsApp and other third-party services",
    body: (
      <>
        <p>
          If you connect third-party services, information may be exchanged
          with those providers to deliver the features you request. These may
          include Meta services, WhatsApp infrastructure, AI service providers,
          hosting and database providers, email providers and payment providers
          such as Paystack or Flutterwave where enabled.
        </p>
        <p>
          Your use of those services is also subject to their own terms and
          privacy policies. NOMAD does not own or control those third-party
          services.
        </p>
        <p>
          Advertising budgets are paid directly to Meta through the user&apos;s own
          Meta advertising account. NOMAD does not hold users&apos; advertising
          funds or operate an internal advertising wallet.
        </p>
      </>
    ),
  },
  {
    title: "5. AI-assisted features",
    body: (
      <p>
        Information you submit may be processed by AI service providers to
        generate campaign strategies, recommendations, copy or other requested
        outputs. AI-generated content may be inaccurate or unsuitable. You are
        responsible for reviewing outputs before using them, especially before
        approving or publishing advertising campaigns. Do not submit passwords,
        payment-card details or other sensitive information in AI prompts.
      </p>
    ),
  },
  {
    title: "6. Sharing and disclosure",
    body: (
      <p>
        We may disclose information to service providers acting on our behalf,
        third-party services you choose to connect, payment providers involved
        in a transaction, and public authorities where required by law. We do
        not describe this as a sale of personal data. We do not give third
        parties permission to use your connected-account credentials for
        unrelated purposes.
      </p>
    ),
  },
  {
    title: "7. Security",
    body: (
      <p>
        We use technical and organisational safeguards intended to protect
        information, including access controls and encryption measures for
        connected-account credentials. No internet transmission or storage
        system can be guaranteed to be completely secure. You should protect
        your account credentials and notify us if you suspect unauthorized
        access.
      </p>
    ),
  },
  {
    title: "8. Retention and deletion",
    body: (
      <p>
        We retain personal information for as long as reasonably necessary to
        provide the service, maintain security and records, resolve disputes
        and comply with applicable legal obligations. Some transaction or
        audit records may need to be retained for legitimate legal or
        accounting purposes, with personal information minimized where
        appropriate. When information is no longer required, we will take
        appropriate steps to delete or de-identify it. See our{" "}
        <Link href="/data-deletion">Data Deletion page</Link> to request
        deletion.
      </p>
    ),
  },
  {
    title: "9. Your privacy rights",
    body: (
      <p>
        Subject to applicable law, you may have rights to request access to,
        correction of, deletion of or restriction of processing of your
        personal information, and to raise an objection or complaint. To
        exercise a right, email{" "}
        <a href="mailto:chopute7@gmail.com">chopute7@gmail.com</a>. We may need
        to verify your identity before responding.
      </p>
    ),
  },
  {
    title: "10. International processing",
    body: (
      <p>
        Our service providers may process information in countries other than
        your own. Where applicable, we take steps intended to ensure that
        cross-border processing is handled in accordance with relevant data
        protection requirements.
      </p>
    ),
  },
  {
    title: "11. Children's privacy",
    body: (
      <p>
        NOMAD is a business advertising service and is not intended for
        children. Do not create an account or submit a child&apos;s personal
        information through the service.
      </p>
    ),
  },
  {
    title: "12. Changes and contact",
    body: (
      <p>
        We may update this policy as the service or applicable requirements
        change. The latest version will be published on this page. For
        questions or requests, contact{" "}
        <a href="mailto:chopute7@gmail.com">chopute7@gmail.com</a>.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-paper px-6 py-12 text-ink sm:px-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="text-sm font-semibold">← nomad.</Link>
        <p className="mt-12 text-sm font-medium uppercase tracking-wide text-accent">Legal</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">Privacy Policy</h1>
        <p className="mt-3 text-sm text-ink-muted">Last updated: 15 December 2026</p>
        <p className="mt-6 leading-7 text-ink-muted">
          This policy describes how Chopute handles personal information when
          you use NOMAD. It should be read together with our{" "}
          <Link href="/terms" className="text-accent underline">Terms of Service</Link>.
        </p>
        <div className="mt-10 space-y-9">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-lg font-semibold">{section.title}</h2>
              <div className="mt-3 space-y-3 text-sm leading-7 text-ink-muted [&_a]:text-accent [&_a]:underline [&_li]:ml-5 [&_li]:list-disc">
                {section.body}
              </div>
            </section>
          ))}
        </div>
        <footer className="mt-16 border-t border-border pt-6 text-sm text-ink-muted">
          <Link href="/terms" className="mr-5 underline">Terms</Link>
          <Link href="/data-deletion" className="mr-5 underline">Data deletion</Link>
          <a href="mailto:chopute7@gmail.com" className="underline">Contact</a>
        </footer>
      </div>
    </main>
  );
}
