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
  status: "success" | "failed" | "abandoned" | string;
}

function requireSecretKey(): string {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new PaymentsNotConfiguredError("PAYSTACK_SECRET_KEY");
  return key;
}

/** Verifies the `x-paystack-signature` header against the raw request body. */
export function verifyPaystackSignature(rawBody: string, signatureHeader: string | null): boolean {
  if (!signatureHeader) return false;
  const secret = requireSecretKey();
  const expected = createHmac("sha512", secret).update(rawBody).digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(signatureHeader, "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return timingSafeEqual(expectedBuf, actualBuf);
}

export function parsePaystackChargeEvent(body: unknown): VerifiedPaystackEvent | null {
  if (typeof body !== "object" || body === null) return null;
  const event = body as Record<string, unknown>;
  if (event.event !== "charge.success" && !(event.event as string | undefined)?.startsWith("charge.")) {
    return null;
  }
  const data = event.data as Record<string, unknown> | undefined;
  if (!data) return null;

  const reference = data.reference;
  const amount = data.amount;
  const currency = data.currency;
  if (typeof reference !== "string" || typeof amount !== "number" || typeof currency !== "string") {
    return null;
  }

  return {
    reference,
    amountMinorUnits: amount,
    currency,
    customerEmail: (data.customer as Record<string, unknown> | undefined)?.email as
      | string
      | undefined,
    status: (data.status as string | undefined) ?? "unknown",
  };
}
