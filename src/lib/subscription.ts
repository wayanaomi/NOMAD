import "server-only";

import { prisma } from "@/lib/db";

export async function getSubscriptionAccess(userId: string) {
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    select: {
      id: true,
      provider: true,
      status: true,
      amount: true,
      currency: true,
      currentPeriodStart: true,
      currentPeriodEnd: true,
      cancelAtPeriodEnd: true,
      canceledAt: true,
      manualGrantReason: true,
      providerSubscriptionId: true,
      providerEmailTokenEncrypted: true,
    },
  });

  const canCancelRenewal =
    subscription?.provider === "PAYSTACK" &&
    subscription.status === "ACTIVE" &&
    subscription.currentPeriodEnd !== null &&
    subscription.currentPeriodEnd > new Date() &&
    !subscription.cancelAtPeriodEnd &&
    Boolean(subscription.providerSubscriptionId) &&
    Boolean(subscription.providerEmailTokenEncrypted);

  const publicSubscription = subscription
    ? {
        id: subscription.id,
        provider: subscription.provider,
        status: subscription.status,
        amount: subscription.amount,
        currency: subscription.currency,
        currentPeriodStart: subscription.currentPeriodStart,
        currentPeriodEnd: subscription.currentPeriodEnd,
        cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
        canceledAt: subscription.canceledAt,
        manualGrantReason: subscription.manualGrantReason,
      }
    : null;

  const now = new Date();

  const hasPremium =
    subscription?.status === "ACTIVE" &&
    (!subscription.currentPeriodStart ||
      subscription.currentPeriodStart <= now) &&
    subscription.currentPeriodEnd !== null &&
    subscription.currentPeriodEnd > now;

  let displayStatus = subscription?.status ?? "FREE";

  if (
    subscription?.status === "ACTIVE" &&
    subscription.currentPeriodEnd &&
    subscription.currentPeriodEnd <= now
  ) {
    displayStatus = "EXPIRED";
  }

  return {
    subscription: publicSubscription,
    hasPremium,
    displayStatus,
    canCancelRenewal,
  };
}

export async function requirePremiumAccess(userId: string) {
  const access = await getSubscriptionAccess(userId);

  if (!access.hasPremium) {
    throw new Error("An active NOMAD Premium subscription is required.");
  }

  return access;
}
