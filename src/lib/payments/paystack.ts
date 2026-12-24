import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

export class PaymentsNotConfiguredError extends Error {
  constructor(missing: string) {
    super(`Payment provider is not configured: ${missing} is missing.`);
    this.name = "PaymentsNotConfiguredError";
  }
}

export interface VerifiedPaystackEvent {
  reference: string;
  amountMinorUnits: number;
  currency: string;
  customerEmail?: string;
  status: "success";
}

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new PaymentsNotConfiguredError(name);
  return value;
}

function safeEqualHex(expected: string, actual: string): boolean {
  if (!/^[a-f0-9]{128}$/i.test(actual)) return false;

  const expectedBuffer = Buffer.from(expected, "hex");
  const actualBuffer = Buffer.from(actual, "hex");

  return (
    expectedBuffer.length === actualBuffer.length &&
    timingSafeEqual(expectedBuffer, actualBuffer)
  );
}

/**
 * Supports Paystack's timestamped webhook signature and legacy signature.
 * Always pass the untouched raw request body.
 */
export function verifyPaystackSignature(
  rawBody: string,
  signatureHeader: string | null,
  legacySignatureHeader: string | null
): boolean {
  if (signatureHeader) {
    const secret = process.env.PAYSTACK_WEBHOOK_SECRET?.trim();
    if (!secret) {
      throw new PaymentsNotConfiguredError("PAYSTACK_WEBHOOK_SECRET");
    }

    const timestampMatch = signatureHeader.match(/(?:^|,)\s*t=(\d+)/);
    const signatures = [...signatureHeader.matchAll(
      /(?:^|,)\s*v1=([^,\s]+):([a-f0-9]{128})/gi
    )];

    if (!timestampMatch || signatures.length === 0) return false;

    const timestamp = Number(timestampMatch[1]);
    const now = Math.floor(Date.now() / 1000);

    if (
      !Number.isSafeInteger(timestamp) ||
      Math.abs(now - timestamp) > 300
    ) {
      return false;
    }

    const expected = createHmac("sha512", secret)
      .update(`${timestamp}.${rawBody}`)
      .digest("hex");

    return signatures.some((match) => safeEqualHex(expected, match[2]));
  }

  if (!legacySignatureHeader) return false;

  const secret = requiredEnv("PAYSTACK_SECRET_KEY");
  const expected = createHmac("sha512", secret)
    .update(rawBody)
    .digest("hex");

  return safeEqualHex(expected, legacySignatureHeader);
}

export function parsePaystackChargeEvent(
  body: unknown
): VerifiedPaystackEvent | null {
  if (typeof body !== "object" || body === null) return null;

  const event = body as Record<string, unknown>;
  if (event.event !== "charge.success") return null;

  if (typeof event.data !== "object" || event.data === null) return null;

  const data = event.data as Record<string, unknown>;
  const reference = data.reference;
  const amount = data.amount;
  const currency = data.currency;
  const status = data.status;

  if (
    typeof reference !== "string" ||
    !reference.trim() ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    typeof currency !== "string" ||
    !/^[A-Z]{3}$/.test(currency) ||
    status !== "success"
  ) {
    return null;
  }

  const customer =
    typeof data.customer === "object" && data.customer !== null
      ? (data.customer as Record<string, unknown>)
      : undefined;

  return {
    reference,
    amountMinorUnits: amount,
    currency,
    customerEmail:
      typeof customer?.email === "string"
        ? customer.email.toLowerCase()
        : undefined,
    status: "success",
  };
}

export async function initializePaystackTransaction(input: {
  email: string;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, string>;
}) {
  const secret = requiredEnv("PAYSTACK_SECRET_KEY");
  const plan = requiredEnv("PAYSTACK_PREMIUM_PLAN_CODE");

  const response = await fetch(
    "https://api.paystack.co/transaction/initialize",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: input.email,
        amount: 2500000,
        currency: "NGN",
        reference: input.reference,
        plan,
        callback_url: input.callbackUrl,
        metadata: input.metadata,
      }),
      cache: "no-store",
    }
  );

  const result = await response.json();

  if (!response.ok || result.status !== true || !result.data?.authorization_url) {
    throw new Error(
      typeof result.message === "string"
        ? result.message
        : "Unable to initialize Paystack checkout."
    );
  }

  return {
    authorizationUrl: result.data.authorization_url as string,
    accessCode: result.data.access_code as string,
    reference: result.data.reference as string,
  };
}

export async function verifyPaystackTransaction(reference: string) {
  const secret = requiredEnv("PAYSTACK_SECRET_KEY");

  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: { Authorization: `Bearer ${secret}` },
      cache: "no-store",
    }
  );

  const result = await response.json();

  if (!response.ok || result.status !== true || !result.data) {
    throw new Error("Unable to verify Paystack transaction.");
  }

  return result.data as {
    reference: string;
    status: string;
    amount: number;
    currency: string;
    plan?: string | { plan_code?: string };
    plan_object?: { plan_code?: string };
    customer?: { email?: string };
    metadata?: Record<string, unknown> | string;
    subscription?: { subscription_code?: string };
    paid_at?: string;
  };
}


/**
 * Stops future recurring charges for a Paystack subscription.
 * The caller must keep local Premium access until the paid period ends.
 */
export async function disablePaystackSubscription(input: {
  code: string;
  token: string;
}) {
  const secret = requiredEnv("PAYSTACK_SECRET_KEY");

  const response = await fetch(
    "https://api.paystack.co/subscription/disable",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        code: input.code,
        token: input.token,
      }),
      cache: "no-store",
    }
  );

  const result = await response.json();

  if (!response.ok || result.status !== true) {
    throw new Error(
      typeof result.message === "string"
        ? result.message
        : "Unable to cancel the Paystack subscription."
    );
  }

  return { success: true as const };
}
