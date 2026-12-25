"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { PremiumPaymentMode, SubscriptionProvider, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/admin";

function getText(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

export async function grantPremium(formData: FormData) {
  const admin = await requireSuperAdmin();

  const userId = getText(formData, "userId");
  const duration = getText(formData, "duration");
  const reason = getText(formData, "reason");

  if (!userId || reason.length < 8 || reason.length > 500) {
    throw new Error("Select a user and provide a reason of 8–500 characters.");
  }

  let days: number;

  if (duration === "30" || duration === "90" || duration === "365") {
    days = Number(duration);
  } else if (duration === "custom") {
    days = Number(getText(formData, "customDays"));

    if (!Number.isInteger(days) || days < 1 || days > 3650) {
      throw new Error("Custom duration must be between 1 and 3650 days.");
    }
  } else {
    throw new Error("Invalid Premium duration.");
  }

  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true },
    });

    if (!user) throw new Error("User not found.");

    const liveProviderAccess = await tx.subscription.findFirst({
      where: { userId, provider: SubscriptionProvider.PAYSTACK, paymentMode: PremiumPaymentMode.LIVE, status: SubscriptionStatus.ACTIVE, currentPeriodEnd: { gt: now } },
    });
    if (liveProviderAccess) throw new Error("This account already has active Live Premium billing.");

    const existing = await tx.subscription.findFirst({
      where: { userId, provider: SubscriptionProvider.MANUAL },
      orderBy: { createdAt: "desc" },
    });

    const start =
      existing?.status === SubscriptionStatus.ACTIVE &&
      existing.currentPeriodEnd &&
      existing.currentPeriodEnd > now
        ? existing.currentPeriodEnd
        : now;

    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + days);

    const subscription = existing
      ? await tx.subscription.update({
          where: { id: existing.id },
          data: {
            paymentMode: PremiumPaymentMode.MANUAL, status: SubscriptionStatus.ACTIVE, amount: 25000, currency: "NGN",
            currentPeriodStart: start, currentPeriodEnd: end, cancelAtPeriodEnd: false, canceledAt: null,
            manualGrantReason: reason, grantedByUserId: admin.id, providerSubscriptionId: null,
          },
        })
      : await tx.subscription.create({
          data: {
            userId,
            provider: SubscriptionProvider.MANUAL,
            paymentMode: PremiumPaymentMode.MANUAL,
            status: SubscriptionStatus.ACTIVE,
            amount: 25000,
            currency: "NGN",
            currentPeriodStart: start,
            currentPeriodEnd: end,
            manualGrantReason: reason,
            grantedByUserId: admin.id,
          },
        });

    await tx.auditLog.create({
      data: {
        userId: admin.id,
        action: "ADMIN_PREMIUM_GRANTED",
        entityType: "Subscription",
        entityId: subscription.id,
        metadata: {
          targetUserId: user.id,
          targetEmail: user.email,
          durationDays: days,
          reason,
          periodStart: start.toISOString(),
          periodEnd: end.toISOString(),
          provider: "MANUAL",
        },
      },
    });
  });

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath("/admin/subscriptions");
  redirect("/admin/subscriptions?updated=grant");
}

export async function revokeManualPremium(formData: FormData) {
  const admin = await requireSuperAdmin();
  const subscriptionId = getText(formData, "subscriptionId");
  const reason = getText(formData, "reason");

  if (!subscriptionId || reason.length < 8 || reason.length > 500) {
    throw new Error("Provide a valid subscription and revocation reason.");
  }

  await prisma.$transaction(async (tx) => {
    const subscription = await tx.subscription.findUnique({
      where: { id: subscriptionId },
      include: { user: { select: { email: true } } },
    });

    if (!subscription) throw new Error("Subscription not found.");

    if (subscription.provider !== SubscriptionProvider.MANUAL) {
      throw new Error(
        "Only manual Premium grants can be revoked here. Provider-managed billing must be handled with its provider."
      );
    }

    if (subscription.status !== SubscriptionStatus.ACTIVE) {
      throw new Error("This manual Premium grant is not active.");
    }

    await tx.subscription.update({
      where: { id: subscriptionId },
      data: {
        status: SubscriptionStatus.CANCELED,
        canceledAt: new Date(),
        cancelAtPeriodEnd: false,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: admin.id,
        action: "ADMIN_PREMIUM_REVOKED",
        entityType: "Subscription",
        entityId: subscription.id,
        metadata: {
          targetUserId: subscription.userId,
          targetEmail: subscription.user.email,
          reason,
          previousPeriodEnd:
            subscription.currentPeriodEnd?.toISOString() ?? null,
        },
      },
    });
  });

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath("/admin/subscriptions");
  redirect("/admin/subscriptions?updated=revoke");
}
