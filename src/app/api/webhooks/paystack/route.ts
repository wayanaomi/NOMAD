import { NextResponse } from "next/server";
import { verifyPaystackSignature, parsePaystackChargeEvent } from "@/lib/payments/paystack";
import { recordConfirmedPurchase } from "@/lib/services/checkout-service";

/**
 * Paystack webhook. Verifies the HMAC signature against the raw body before
 * trusting anything, and is idempotent on the provider's transaction
 * reference so retried deliveries never create duplicate purchase records.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature");

  let validSignature: boolean;
  try {
    validSignature = verifyPaystackSignature(rawBody, signature);
  } catch {
    // PaymentsNotConfiguredError or similar — treat as rejected, not a crash.
    return NextResponse.json({ error: "Payments not configured." }, { status: 503 });
  }

  if (!validSignature) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  const parsedBody = JSON.parse(rawBody);
  const event = parsePaystackChargeEvent(parsedBody);
  if (!event || event.status !== "success") {
    return NextResponse.json({ received: true });
  }

  const metadata = parsedBody?.data?.metadata ?? {};
  const workspaceId = metadata.workspaceId;
  const productId = metadata.productId;
  if (!workspaceId || !productId) {
    console.error("[paystack-webhook] Missing workspaceId/productId metadata", event.reference);
    return NextResponse.json({ received: true });
  }

  await recordConfirmedPurchase({
    workspaceId,
    productId,
    providerReference: event.reference,
    amountMinorUnits: event.amountMinorUnits,
    currency: event.currency,
    customerEmail: event.customerEmail,
  });

  return NextResponse.json({ received: true });
}
