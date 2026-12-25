import { NextRequest, NextResponse } from "next/server";
import { identifyPaystackWebhookMode } from "@/lib/payments/paystack";
import {
  processPremiumCharge,
  processPremiumSubscriptionCreated,
  processPremiumSubscriptionEvent,
} from "@/lib/payments/paystack-premium";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();

  const paymentMode = identifyPaystackWebhookMode(
    rawBody,
    request.headers.get("paystack-signature"),
    request.headers.get("x-paystack-signature")
  );

  if (!paymentMode) {
    return NextResponse.json(
      { error: "Invalid webhook signature." },
      { status: 401 }
    );
  }

  let body: Record<string, unknown>;

  try {
    const parsed: unknown = JSON.parse(rawBody);

    if (typeof parsed !== "object" || parsed === null) {
      throw new Error("Invalid webhook payload.");
    }

    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Invalid webhook payload." },
      { status: 400 }
    );
  }

  const event = body.event;
  const data = body.data;

  if (event === "ping") {
    return NextResponse.json({ received: true });
  }

  try {
    switch (event) {
      case "charge.success": {
        if (typeof data !== "object" || data === null) break;

        const charge = data as Record<string, unknown>;
        const reference =
          typeof charge.reference === "string" ? charge.reference : null;

        if (reference) {
          await processPremiumCharge(reference, data, paymentMode);
        }
        break;
      }

      case "subscription.create":
        await processPremiumSubscriptionCreated(data, paymentMode);
        break;

      case "subscription.not_renew":
      case "subscription.disable":
      case "invoice.payment_failed":
        await processPremiumSubscriptionEvent(event, data, paymentMode);
        break;

      // These events do not independently activate or extend Premium.
      case "invoice.create":
      case "invoice.update":
        break;

      default:
        // A validly signed event we do not use should not trigger retries.
        break;
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error(
      "[paystack-webhook] Event processing failed:",
      event,
      error instanceof Error ? error.message : "Unknown error"
    );

    // Non-2xx allows Paystack to retry transient processing failures.
    return NextResponse.json(
      { error: "Webhook processing failed." },
      { status: 500 }
    );
  }
}
