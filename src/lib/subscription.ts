import "server-only";

import { prisma } from "@/lib/db";

export async function getSubscriptionAccess(userId: string) {
  const now = new Date();
  const subscriptions = await prisma.subscription.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, provider: true, paymentMode: true, status: true, amount: true,
      currency: true, currentPeriodStart: true, currentPeriodEnd: true,
      cancelAtPeriodEnd: true, canceledAt: true, manualGrantReason: true,
      providerSubscriptionId: true, providerEmailTokenEncrypted: true,
    },
  });

  const eligible = subscriptions.filter((item) =>
    item.paymentMode === "LIVE" || item.paymentMode === "MANUAL"
  );
  const active = eligible.find((item) =>
    (item.status === "ACTIVE" || item.status === "PAST_DUE") &&
    (!item.currentPeriodStart || item.currentPeriodStart <= now) &&
    item.currentPeriodEnd !== null && item.currentPeriodEnd > now
  );
  const subscription = active ?? eligible[0] ?? subscriptions[0] ?? null;
  const hasPremium = Boolean(active);
  const canCancelRenewal = Boolean(
    active?.provider === "PAYSTACK" && active.paymentMode === "LIVE" &&
    active.currentPeriodEnd && !active.cancelAtPeriodEnd &&
    active.providerSubscriptionId && active.providerEmailTokenEncrypted
  );
  const publicSubscription = subscription ? {
    id: subscription.id, provider: subscription.provider, paymentMode: subscription.paymentMode,
    status: subscription.status, amount: subscription.amount, currency: subscription.currency,
    currentPeriodStart: subscription.currentPeriodStart, currentPeriodEnd: subscription.currentPeriodEnd,
    cancelAtPeriodEnd: subscription.cancelAtPeriodEnd, canceledAt: subscription.canceledAt,
    manualGrantReason: subscription.manualGrantReason,
  } : null;
  let displayStatus: string = subscription?.status ?? "FREE";
  if (
    (subscription?.status === "ACTIVE" || subscription?.status === "PAST_DUE") &&
    subscription.currentPeriodEnd &&
    subscription.currentPeriodEnd <= now
  ) {
    displayStatus = "EXPIRED";
  }
  if (subscription?.paymentMode === "TEST" && subscription.status === "ACTIVE") {
    displayStatus = "TEST_ONLY";
  }
  return { subscription: publicSubscription, hasPremium, displayStatus, canCancelRenewal };
}

export async function requirePremiumAccess(userId: string) {
  const access = await getSubscriptionAccess(userId);
  if (!access.hasPremium) throw new Error("An active NOMAD Premium subscription is required.");
  return access;
}
