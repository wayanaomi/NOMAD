import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { SubscriptionProvider } from "@prisma/client";
import { processPremiumCharge } from "@/lib/payments/paystack-premium";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function subscriptionUrl(status: string) {
  const base = process.env.NEXT_PUBLIC_APP_URL;

  if (!base) {
    throw new Error("Application URL is not configured.");
  }

  const url = new URL("/dashboard/subscription", base);
  url.searchParams.set("payment", status);
  return url;
}

export async function GET(request: NextRequest) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.redirect(subscriptionUrl("sign_in_required"));
  }

  const reference = request.nextUrl.searchParams.get("reference");

  if (!reference || reference.length > 100) {
    return NextResponse.redirect(subscriptionUrl("invalid_reference"));
  }

  try {
    // Verify that this payment belongs to the signed-in user's account
    // before asking the shared processor to verify it with Paystack.
    const payment = await prisma.subscriptionPayment.findUnique({
      where: { providerReference: reference },
      include: {
        subscription: {
          select: {
            id: true,
            userId: true,
            provider: true,
          },
        },
      },
    });

    if (
      !payment ||
      payment.provider !== SubscriptionProvider.PAYSTACK ||
      !payment.subscription ||
      payment.subscription.provider !== SubscriptionProvider.PAYSTACK ||
      payment.subscription.userId !== session.user.id
    ) {
      return NextResponse.redirect(subscriptionUrl("payment_not_found"));
    }

    if (payment.status === "VERIFIED") {
      return NextResponse.redirect(subscriptionUrl("success"));
    }

    if (payment.status !== "PENDING") {
      return NextResponse.redirect(subscriptionUrl("payment_not_pending"));
    }

    const result = await processPremiumCharge(reference, undefined, payment.paymentMode === "LIVE" ? "LIVE" : "TEST");

    if (result === "processed" || result === "already_processed") {
      return NextResponse.redirect(subscriptionUrl("success"));
    }

    return NextResponse.redirect(
      subscriptionUrl("verification_failed")
    );
  } catch (error) {
    console.error(
      "[premium-payment-verification]",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.redirect(
      subscriptionUrl("verification_failed")
    );
  }
}
