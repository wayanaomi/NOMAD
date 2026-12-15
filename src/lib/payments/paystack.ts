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

function requireSecretKey(): string {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new PaymentsNotConfiguredError("PAYSTACK_SECRET_KEY");
  return key;
}

/** Verifies the x-paystack-signature header against the raw request body. */
export function verifyPaystackSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  if (!signatureHeader) return false;

  const secret = requireSecretKey();
  const expected = createHmac("sha512", secret).update(rawBody).digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(signatureHeader, "utf8");

  if (expectedBuf.length !== actualBuf.length) return false;
  return timingSafeEqual(expectedBuf, actualBuf);
}

/** Accept only structurally valid successful charge events. */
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
    reference.trim().length === 0 ||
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

  const customerEmail =
    typeof customer?.email === "string" ? customer.email : undefined;

  return {
    reference,
    amountMinorUnits: amount,
    currency,
    customerEmail,
    status: "success",
  };
}
