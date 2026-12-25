"use server";

import "server-only";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import {
  SubscriptionPaymentStatus,
  SubscriptionProvider,
  SubscriptionStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireWorkspace } from "@/lib/session";
import { decryptSecret } from "@/lib/crypto";
import {
  disablePaystackSubscription,
  initializePaystackTransaction,
  getPremiumPaymentMode,
} from "@/lib/payments/paystack";

export async function startPremiumCheckout() {
  if (process.env.ENABLE_PAYSTACK_PREMIUM !== "true") {
    throw new Error("NOMAD Premium checkout is temporarily unavailable.");
  }

  const mode = getPremiumPaymentMode();
  const { userId } = await requireWorkspace();

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true },
  });

  if (!user) throw new Error("Account not found.");

  const reference = `NOMAD_PREMIUM_${randomUUID().replace(/-/g, "")}`;

  const payment = await prisma.$transaction(async (tx) => {
    // Serialize checkout attempts for this account, including the
    // case where the account does not yet have a subscription row.
    await tx.$executeRaw`
      SELECT pg_advisory_xact_lock(hashtext(${userId}))
    `;

    const manualAccess = await tx.subscription.findFirst({
      where: { userId, provider: SubscriptionProvider.MANUAL, status: SubscriptionStatus.ACTIVE, currentPeriodEnd: { gt: new Date() } },
    });
    if (manualAccess) throw new Error("Your account already has active Premium access.");

    const existing = await tx.subscription.findFirst({
      where: { userId, provider: SubscriptionProvider.PAYSTACK, paymentMode: mode },
      orderBy: { createdAt: "desc" },
    });

    if (
      existing?.status === SubscriptionStatus.ACTIVE &&
      existing.currentPeriodEnd &&
      existing.currentPeriodEnd > new Date()
    ) {
      throw new Error("Your Premium subscription is already active.");
    }

    if (existing?.providerSubscriptionId) {
      throw new Error(
        "Your previous Paystack subscription must be resolved before starting another one."
      );
    }

    // Never assume an old pending payment failed. Paystack may still
    // confirm a late payment through its webhook.
    const pendingPayment = await tx.subscriptionPayment.findFirst({
      where: {
        subscription: { userId },
        provider: SubscriptionProvider.PAYSTACK,
        paymentMode: mode,
        status: SubscriptionPaymentStatus.PENDING,
      },
      select: { id: true },
    });

    if (pendingPayment) {
      throw new Error(
        "A previous Premium payment is still awaiting confirmation. Please contact support before starting another checkout."
      );
    }

    const subscription = existing
      ? existing
      : await tx.subscription.create({
          data: {
            userId,
            provider: SubscriptionProvider.PAYSTACK,
            paymentMode: mode,
            status: SubscriptionStatus.PENDING,
            amount: 25000,
            currency: "NGN",
          },
        });

    // Preserve existing billing dates and payment credentials.
    if (subscription.status !== SubscriptionStatus.ACTIVE) {
      await tx.subscription.update({
        where: { id: subscription.id },
        data: {
          status: SubscriptionStatus.PENDING,
          amount: 25000,
          currency: "NGN",
        },
      });
    }

    return tx.subscriptionPayment.create({
      data: {
        subscriptionId: subscription.id,
        provider: SubscriptionProvider.PAYSTACK,
        paymentMode: mode,
        providerReference: reference,
        amount: 25000,
        currency: "NGN",
        status: SubscriptionPaymentStatus.PENDING,
      },
    });
  });

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");

  if (!baseUrl) {
    await prisma.subscriptionPayment.update({
      where: { id: payment.id },
      data: { status: SubscriptionPaymentStatus.FAILED },
    });
    throw new Error("Application URL is not configured.");
  }

  const callbackUrl = new URL(
    "/dashboard/subscription/verify",
    baseUrl
  ).toString();

  let authorizationUrl: string;

  try {
    const checkout = await initializePaystackTransaction({
      mode,
      email: user.email,
      reference,
      callbackUrl,
      metadata: {
        purpose: "NOMAD_PREMIUM",
        userId: user.id,
        subscriptionId: payment.subscriptionId!,
      },
    });

    if (checkout.reference !== reference) {
      throw new Error("Paystack returned an unexpected payment reference.");
    }

    authorizationUrl = checkout.authorizationUrl;
  } catch (error) {
    await prisma.subscriptionPayment.update({
      where: { id: payment.id },
      data: { status: SubscriptionPaymentStatus.FAILED },
    });

    console.error(
      "Premium checkout initialization failed:",
      error instanceof Error ? error.message : "Unknown error"
    );

    throw new Error(
      "Unable to start Premium checkout. Please try again later."
    );
  }

  // Keep redirect outside the try/catch because Next.js implements
  // redirect by throwing an internal navigation signal.
  redirect(authorizationUrl);
}


/**
 * Cancels future Paystack renewals while preserving access through
 * the already-paid subscription period.
 */
export async function cancelPremiumRenewal() {
  const { userId, workspace } = await requireWorkspace();

  const subscription = await prisma.subscription.findFirst({
    where: { userId, provider: SubscriptionProvider.PAYSTACK, paymentMode: "LIVE" },
    orderBy: { createdAt: "desc" },
  });

  if (
    !subscription ||
    subscription.provider !== SubscriptionProvider.PAYSTACK ||
    subscription.status !== SubscriptionStatus.ACTIVE ||
    !subscription.currentPeriodEnd ||
    subscription.currentPeriodEnd <= new Date()
  ) {
    throw new Error("There is no active Paystack Premium subscription to cancel.");
  }

  if (subscription.cancelAtPeriodEnd) {
    redirect("/dashboard/subscription?payment=cancellation-pending");
  }

  if (
    !subscription.providerSubscriptionId ||
    !subscription.providerEmailTokenEncrypted
  ) {
    throw new Error(
      "Your Paystack subscription details are not available yet. Please contact support."
    );
  }

  // The token is decrypted only on the server and is never returned
  // to the browser or included in audit metadata.
  const emailToken = decryptSecret(
    subscription.providerEmailTokenEncrypted
  );
  const accessUntil = subscription.currentPeriodEnd;

  await disablePaystackSubscription({
    code: subscription.providerSubscriptionId,
    token: emailToken,
    mode: subscription.paymentMode === "LIVE" ? "LIVE" : "TEST",
  });

  await prisma.$transaction(async (tx) => {
    const updated = await tx.subscription.updateMany({
      where: {
        id: subscription.id,
        provider: SubscriptionProvider.PAYSTACK,
        status: SubscriptionStatus.ACTIVE,
        cancelAtPeriodEnd: false,
      },
      data: {
        cancelAtPeriodEnd: true,
        canceledAt: new Date(),
      },
    });

    if (updated.count > 0) {
      await tx.auditLog.create({
        data: {
          workspaceId: workspace.id,
          userId,
          action: "PREMIUM_RENEWAL_CANCELED",
          entityType: "Subscription",
          entityId: subscription.id,
          metadata: {
            provider: "PAYSTACK",
            subscriptionCode: subscription.providerSubscriptionId,
            accessUntil: accessUntil.toISOString(),
          },
        },
      });
    }
  });

  redirect("/dashboard/subscription?payment=cancellation-pending");
}
