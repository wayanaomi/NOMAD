import { Resend } from "resend";
import { ConfigurationError } from "@/lib/crypto";

let client: Resend | null = null;

function getClient(): Resend {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new ConfigurationError(
      "RESEND_API_KEY is not configured. Transactional email (verification, " +
        "password reset) cannot be sent until this is set."
    );
  }
  if (!client) client = new Resend(apiKey);
  return client;
}

interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
}

/** Throws ConfigurationError if no email provider is configured. Never fakes delivery. */
export async function sendEmail({ to, subject, html }: SendEmailInput): Promise<void> {
  const resend = getClient();
  const from = process.env.EMAIL_FROM ?? "Nomad <onboarding@resend.dev>";
  const result = await resend.emails.send({ from, to, subject, html });
  if (result.error) {
    throw new Error(`Email provider rejected the message: ${result.error.message}`);
  }
}
