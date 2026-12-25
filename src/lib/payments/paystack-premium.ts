import "server-only";

import {
  SubscriptionPaymentStatus,
  SubscriptionProvider,
  SubscriptionStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db";
import { encryptSecret } from "@/lib/crypto";
import { PremiumPaymentMode, verifyPaystackTransaction } from "@/lib/payments/paystack";

const PREMIUM_AMOUNT_KOBO = 2_500_000;
const PREMIUM_AMOUNT_NAIRA = 25_000;

type JsonObject = Record<string, unknown>;

function object(value: unknown): JsonObject | null {
  return typeof value === "object" && value !== null
    ? value as JsonObject
    : null;
}

function stringValue(value: unknown): string | null {
  return typeof value === "string" && value.trim()
    ? value.trim()
    : null;
}

function parseMetadata(value: unknown): JsonObject | null {
  if (typeof value === "string") {
    try {
      return object(JSON.parse(value));
    } catch {
      return null;
    }
  }

  return object(value);
}

function addOneMonth(date: Date): Date {
  const result = new Date(date);
  const day = result.getDate();

  result.setDate(1);
  result.setMonth(result.getMonth() + 1);

  const lastDay = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0
  ).getDate();

  result.setDate(Math.min(day, lastDay));
  return result;
}

async function findOrCreatePayment(input: {
  reference: string;
  subscriptionId: string;
  mode: PremiumPaymentMode;
}) {
  const existing = await prisma.subscriptionPayment.findUnique({
    where: { providerReference: input.reference },
  });

  if (existing) {
    if (
      existing.provider !== SubscriptionProvider.PAYSTACK ||
      existing.paymentMode !== input.mode ||
      existing.subscriptionId !== input.subscriptionId
    ) {
      throw new Error("Payment reference is already assigned elsewhere.");
    }

    return existing;
  }

  try {
    return await prisma.subscriptionPayment.create({
      data: {
        subscriptionId: input.subscriptionId,
        provider: SubscriptionProvider.PAYSTACK,
        paymentMode: input.mode,
        providerReference: input.reference,
        amount: PREMIUM_AMOUNT_NAIRA,
        currency: "NGN",
        status: SubscriptionPaymentStatus.PENDING,
      },
    });
  } catch (error) {
    const duplicate = await prisma.subscriptionPayment.findUnique({
      where: { providerReference: input.reference },
    });

    if (
      duplicate?.provider === SubscriptionProvider.PAYSTACK &&
      duplicate.paymentMode === input.mode &&
      duplicate.subscriptionId === input.subscriptionId
    ) {
      return duplicate;
    }

    throw error;
  }
}

/**
 * Verifies a charge directly with Paystack, then activates or renews
 * the matching Premium subscription exactly once.
 */
export async function processPremiumCharge(
  reference: string,
  webhookData?: unknown,
  mode: PremiumPaymentMode = "TEST"
): Promise<"processed" | "already_processed" | "ignored"> {
  if (!reference || reference.length > 100) return "ignored";

  const verified = await verifyPaystackTransaction(reference, mode);

  if (
    verified.status !== "success" ||
    verified.reference !== reference ||
    verified.amount !== PREMIUM_AMOUNT_KOBO ||
    verified.currency !== "NGN"
  ) {
    throw new Error("Paystack transaction did not match the Premium payment.");
  }

  const metadata = parseMetadata(verified.metadata);
  const webhook = object(webhookData);
  const webhookSubscription = object(webhook?.subscription);
  const verifiedSubscription = object(verified.subscription);

  const configuredPlanCode = process.env[`PAYSTACK_${mode}_PREMIUM_PLAN_CODE`]?.trim() || (mode === "TEST" ? process.env.PAYSTACK_PREMIUM_PLAN_CODE?.trim() : undefined);
  const verifiedPlanCode =
    (typeof verified.plan === "string"
      ? verified.plan
      : verified.plan?.plan_code) ??
    verified.plan_object?.plan_code ??
    null;

  if (!configuredPlanCode) {
    throw new Error("Paystack Premium plan code is not configured.");
  }

  const metadataPurpose = stringValue(metadata?.purpose);
  const metadataUserId = stringValue(metadata?.userId);
  const metadataSubscriptionId = stringValue(metadata?.subscriptionId);

  const subscriptionCode =
    stringValue(verifiedSubscription?.subscription_code) ??
    stringValue(webhookSubscription?.subscription_code);

  const isInitialCheckout =
    metadataPurpose === "NOMAD_PREMIUM" &&
    Boolean(metadataUserId) &&
    Boolean(metadataSubscriptionId);

  if (isInitialCheckout && verifiedPlanCode !== configuredPlanCode) {
    throw new Error("Initial Paystack payment does not match the Premium plan.");
  }

  // Recurring transactions are correlated by their stored Paystack
  // subscription code. If Paystack supplies a plan code, it must match.
  if (
    !isInitialCheckout &&
    verifiedPlanCode !== null &&
    verifiedPlanCode !== configuredPlanCode
  ) {
    throw new Error("Recurring Paystack payment has an unexpected plan.");
  }

  const customer = object(verified.customer);
  const customerEmail = stringValue(customer?.email)?.toLowerCase();

  if (!customerEmail) {
    throw new Error("Paystack transaction has no customer email.");
  }

  const paidAtValue = stringValue(verified.paid_at);
  const paidAt = paidAtValue ? new Date(paidAtValue) : new Date();

  if (Number.isNaN(paidAt.getTime())) {
    throw new Error("Paystack returned an invalid payment date.");
  }

  let subscription = null;

  // Initial checkout: bind the transaction to its original account metadata.
  if (
    metadataPurpose === "NOMAD_PREMIUM" &&
    metadataUserId &&
    metadataSubscriptionId
  ) {
    subscription = await prisma.subscription.findFirst({
      where: {
        id: metadataSubscriptionId,
        userId: metadataUserId,
        provider: SubscriptionProvider.PAYSTACK,
        paymentMode: mode,
        user: { email: { equals: customerEmail, mode: "insensitive" } },
      },
      include: { user: { select: { id: true, email: true } } },
    });
  } else if (subscriptionCode) {
    // Recurring checkout: correlate using the Paystack subscription code.
    subscription = await prisma.subscription.findFirst({
      where: {
        provider: SubscriptionProvider.PAYSTACK,
        paymentMode: mode,
        providerSubscriptionId: subscriptionCode,
        user: { email: { equals: customerEmail, mode: "insensitive" } },
      },
      include: { user: { select: { id: true, email: true } } },
    });
  }

  if (!subscription) {
    // A recurring charge must never be assigned by email alone.
    return "ignored";
  }

  const subscriptionEmailToken =
    stringValue(webhookSubscription?.email_token) ??
    stringValue(verifiedSubscription?.email_token);

  // Only the exact initial checkout metadata may establish the
  // Paystack subscription-code association.
  if (isInitialCheckout && subscriptionCode) {
    const linked = await prisma.subscription.updateMany({
      where: {
        id: subscription.id,
        provider: SubscriptionProvider.PAYSTACK,
        paymentMode: mode,
        OR: [
          { providerSubscriptionId: null },
          { providerSubscriptionId: subscriptionCode },
        ],
      },
      data: {
        providerSubscriptionId: subscriptionCode,
        ...(subscriptionEmailToken
          ? { providerEmailTokenEncrypted: encryptSecret(subscriptionEmailToken) }
          : {}),
      },
    });

    if (linked.count !== 1) {
      throw new Error("Could not securely link the Paystack subscription to its checkout.");
    }
  }

  const payment = await findOrCreatePayment({
    reference,
    subscriptionId: subscription.id,
    mode,
  });

  if (payment.status === SubscriptionPaymentStatus.VERIFIED) {
    return "already_processed";
  }

  if (
    payment.status !== SubscriptionPaymentStatus.PENDING &&
    payment.status !== SubscriptionPaymentStatus.FAILED
  ) {
    return "ignored";
  }

  return prisma.$transaction(async (tx) => {
    // Serialize billing-period calculations for this subscription.
    await tx.$queryRaw`
      SELECT "id"
      FROM "Subscription"
      WHERE "id" = ${subscription!.id}
      FOR UPDATE
    `;

    // Read the latest period only after acquiring the row lock.
    const lockedSubscription = await tx.subscription.findUnique({
      where: { id: subscription!.id },
    });

    if (
      !lockedSubscription ||
      lockedSubscription.provider !== SubscriptionProvider.PAYSTACK ||
      lockedSubscription.paymentMode !== mode
    ) {
      throw new Error("The matching Premium subscription no longer exists.");
    }

    // A late Paystack success is authoritative even if an earlier
    // initialization attempt marked its local payment record FAILED.
    const claimed = await tx.subscriptionPayment.updateMany({
      where: {
        id: payment.id,
        status: {
          in: [
            SubscriptionPaymentStatus.PENDING,
            SubscriptionPaymentStatus.FAILED,
          ],
        },
      },
      data: {
        status: SubscriptionPaymentStatus.VERIFIED,
        verifiedAt: paidAt,
      },
    });

    if (claimed.count !== 1) {
      return "already_processed" as const;
    }

    const periodStart =
      lockedSubscription.currentPeriodEnd &&
      lockedSubscription.currentPeriodEnd > paidAt
        ? lockedSubscription.currentPeriodEnd
        : paidAt;

    const periodEnd = addOneMonth(periodStart);

    const updated = await tx.subscription.updateMany({
      where: {
        id: lockedSubscription.id,
        userId: lockedSubscription.userId,
        provider: SubscriptionProvider.PAYSTACK,
        paymentMode: mode,
      },
      data: {
        status: SubscriptionStatus.ACTIVE,
        amount: PREMIUM_AMOUNT_NAIRA,
        currency: "NGN",
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        // Do not undo an already-requested cancellation when a
        // final in-flight payment arrives.
        cancelAtPeriodEnd: lockedSubscription.cancelAtPeriodEnd,
        canceledAt: lockedSubscription.canceledAt,
      },
    });

    if (updated.count !== 1) {
      throw new Error("Could not activate the matching subscription.");
    }

    await tx.auditLog.create({
      data: {
        userId: lockedSubscription.userId,
        action: "PREMIUM_PAYMENT_VERIFIED",
        entityType: "SubscriptionPayment",
        entityId: payment.id,
        metadata: {
          provider: "PAYSTACK",
          reference,
          amount: PREMIUM_AMOUNT_NAIRA,
          currency: "NGN",
          periodStart: periodStart.toISOString(),
          periodEnd: periodEnd.toISOString(),
        },
      },
    });

    return "processed" as const;
  });
}

/**
 * Saves Paystack's recurring subscription credentials encrypted at rest.
 * The first successful charge is still required before Premium is activated.
 */
export async function processPremiumSubscriptionCreated(data: unknown, mode: PremiumPaymentMode) {
  const payload = object(data);
  const customer = object(payload?.customer);

  const code = stringValue(payload?.subscription_code);
  const emailToken = stringValue(payload?.email_token);
  const email = stringValue(customer?.email)?.toLowerCase();

  if (!code || !emailToken || !email) {
    throw new Error("Paystack subscription event is missing required fields.");
  }

  // The charge handler must first bind this Paystack code to the
  // exact local checkout using verified transaction metadata.
  const subscription = await prisma.subscription.findFirst({
    where: {
      provider: SubscriptionProvider.PAYSTACK,
      paymentMode: mode,
      providerSubscriptionId: code,
      user: { email: { equals: email, mode: "insensitive" } },
    },
    select: { id: true },
  });

  if (!subscription) {
    // Return an error so Paystack can retry after charge.success
    // establishes the exact subscription association.
    throw new Error(
      "Paystack subscription event arrived before its verified checkout association."
    );
  }

  await prisma.subscription.update({
    where: { id: subscription.id },
    data: {
      providerEmailTokenEncrypted: encryptSecret(emailToken),
    },
  });
}

export async function processPremiumSubscriptionEvent(
  eventName: string,
  data: unknown,
  mode: PremiumPaymentMode
) {
  const payload = object(data);
  const customer = object(payload?.customer);
  const code = stringValue(payload?.subscription_code);
  const email = stringValue(customer?.email)?.toLowerCase();

  if (!code) return;

  const subscription = await prisma.subscription.findFirst({
    where: {
      provider: SubscriptionProvider.PAYSTACK,
      paymentMode: mode,
      providerSubscriptionId: code,
      ...(email
        ? { user: { email: { equals: email, mode: "insensitive" } } }
        : {}),
    },
    select: { id: true, userId: true, status: true, currentPeriodEnd: true },
  });

  if (!subscription) return;

  if (eventName === "subscription.not_renew") {
    await prisma.subscription.updateMany({
      where: { id: subscription.id },
      data: { cancelAtPeriodEnd: true },
    });
    return;
  }

  if (eventName === "subscription.disable") {
    const paidPeriodStillActive =
      (subscription.status === SubscriptionStatus.ACTIVE ||
        subscription.status === SubscriptionStatus.PAST_DUE) &&
      subscription.currentPeriodEnd !== null &&
      subscription.currentPeriodEnd > new Date();

    await prisma.$transaction([
      prisma.subscription.updateMany({
        where: { id: subscription.id },
        data: {
          // Preserve access already paid for. Expired or non-active
          // subscriptions remain canceled.
          status: paidPeriodStillActive
            ? subscription.status
            : SubscriptionStatus.CANCELED,
          cancelAtPeriodEnd: paidPeriodStillActive,
          canceledAt: new Date(),
        },
      }),
      prisma.auditLog.create({
        data: {
          userId: subscription.userId,
          action: "PREMIUM_SUBSCRIPTION_DISABLED",
          entityType: "Subscription",
          entityId: subscription.id,
          metadata: {
            provider: "PAYSTACK",
            paymentMode: mode,
            subscriptionCode: code,
            accessUntil: paidPeriodStillActive
              ? subscription.currentPeriodEnd!.toISOString()
              : null,
          },
        },
      }),
    ]);
    return;
  }

  if (eventName === "invoice.payment_failed") {
    await prisma.$transaction([
      prisma.subscription.updateMany({
        where: { id: subscription.id },
        data: { status: SubscriptionStatus.PAST_DUE },
      }),
      prisma.auditLog.create({
        data: {
          userId: subscription.userId,
          action: "PREMIUM_PAYMENT_FAILED",
          entityType: "Subscription",
          entityId: subscription.id,
          metadata: { provider: "PAYSTACK", paymentMode: mode, subscriptionCode: code },
        },
      }),
    ]);
  }
}
