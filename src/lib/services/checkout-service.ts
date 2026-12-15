import { prisma } from "@/lib/db";
import { PaymentsNotConfiguredError } from "@/lib/payments/paystack";

interface InitializeResult {
  authorizationUrl: string;
  reference: string;
}

/**
 * Starts a Paystack transaction for a product's checkout and returns the
 * hosted payment page URL. The seller's product price/currency, never a
 * client-supplied amount, is sent to Paystack.
 */
export async function initializeProductCheckout(
  productId: string,
  customerEmail: string
): Promise<InitializeResult> {
  const product = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
  if (!product.price) {
    throw new Error("This product does not have a price configured yet.");
  }

  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) throw new PaymentsNotConfiguredError("PAYSTACK_SECRET_KEY");

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const amountMinorUnits = Math.round(Number(product.price) * 100);

  const response = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: customerEmail,
      amount: amountMinorUnits,
      currency: product.currency ?? "NGN",
      callback_url: `${appUrl}/checkout/${productId}/thank-you`,
      metadata: {
        workspaceId: product.workspaceId,
        productId: product.id,
      },
    }),
  });

  const body = await response.json();
  if (!response.ok || !body.status) {
    throw new Error(body?.message ?? "Paystack rejected the checkout request.");
  }

  return {
    authorizationUrl: body.data.authorization_url,
    reference: body.data.reference,
  };
}

/** Idempotently records a confirmed purchase from a verified Paystack webhook event. */
export async function recordConfirmedPurchase(params: {
  workspaceId: string;
  productId: string;
  providerReference: string;
  amountMinorUnits: number;
  currency: string;
  customerEmail?: string;
}) {
  await prisma.purchase.upsert({
    where: { providerReference: params.providerReference },
    create: {
      workspaceId: params.workspaceId,
      productId: params.productId,
      provider: "PAYSTACK",
      providerReference: params.providerReference,
      amount: params.amountMinorUnits / 100,
      currency: params.currency,
      customerEmail: params.customerEmail,
      status: "CONFIRMED",
      confirmedAt: new Date(),
    },
    update: {
      status: "CONFIRMED",
      confirmedAt: new Date(),
    },
  });
}
