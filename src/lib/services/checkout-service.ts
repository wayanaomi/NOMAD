import { prisma } from "@/lib/db";
import { PaymentsNotConfiguredError } from "@/lib/payments/paystack";
import {
  lockActiveWorkspace,
  WorkspaceUnavailableError,
} from "@/lib/services/workspace-lock";

interface InitializeResult {
  authorizationUrl: string;
  reference: string;
}

/**
 * Starts checkout only after confirming the product and workspace
 * under the same lock used by account deletion.
 */
export async function initializeProductCheckout(
  productId: string,
  customerEmail: string
): Promise<InitializeResult> {
  if (process.env.ENABLE_PAYSTACK !== "true") {
    throw new PaymentsNotConfiguredError("ENABLE_PAYSTACK");
  }

  const product = await prisma.$transaction(async (tx) => {
    const candidate = await tx.product.findUnique({
      where: { id: productId },
    });

    if (!candidate) {
      throw new Error("This product is unavailable for checkout.");
    }

    await lockActiveWorkspace(tx, candidate.workspaceId);

    const currentProduct = await tx.product.findFirst({
      where: {
        id: productId,
        workspaceId: candidate.workspaceId,
        workspace: { deletionRequestedAt: null },
      },
    });

    if (!currentProduct) {
      throw new Error("This product is unavailable for checkout.");
    }

    return currentProduct;
  });

  if (!product.price || Number(product.price) <= 0) {
    throw new Error("This product does not have a valid price configured.");
  }

  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) throw new PaymentsNotConfiguredError("PAYSTACK_SECRET_KEY");

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const amountMinorUnits = Math.round(Number(product.price) * 100);

  if (!Number.isSafeInteger(amountMinorUnits) || amountMinorUnits <= 0) {
    throw new Error("The product price is invalid for checkout.");
  }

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

  if (
    !response.ok ||
    !body?.status ||
    typeof body?.data?.authorization_url !== "string" ||
    typeof body?.data?.reference !== "string"
  ) {
    throw new Error(body?.message ?? "Paystack rejected the checkout request.");
  }

  return {
    authorizationUrl: body.data.authorization_url,
    reference: body.data.reference,
  };
}

/**
 * Records a signature-verified successful Paystack payment.
 *
 * Payments remain recorded even if their original workspace or product
 * has been deleted. In that case, no workspace, product or customer
 * identifiers are retained.
 */
export async function recordConfirmedPurchase(params: {
  workspaceId?: string | null;
  productId?: string | null;
  providerReference: string;
  amountMinorUnits: number;
  currency: string;
  customerEmail?: string;
}) {
  if (process.env.ENABLE_PAYSTACK !== "true") {
    throw new PaymentsNotConfiguredError("ENABLE_PAYSTACK");
  }

  if (
    !params.providerReference.trim() ||
    !Number.isSafeInteger(params.amountMinorUnits) ||
    params.amountMinorUnits <= 0 ||
    !/^[A-Z]{3}$/.test(params.currency)
  ) {
    throw new Error("Invalid verified Paystack transaction details.");
  }

  await prisma.$transaction(
    async (tx) => {
      const existing = await tx.purchase.findUnique({
        where: { providerReference: params.providerReference },
      });

      if (existing) {
        if (
          existing.provider !== "PAYSTACK" ||
          Number(existing.amount) !== params.amountMinorUnits / 100 ||
          existing.currency !== params.currency
        ) {
          throw new Error(
            "Paystack reference already exists with different transaction details."
          );
        }

        if (existing.status !== "CONFIRMED") {
          await tx.purchase.update({
            where: { id: existing.id },
            data: {
              status: "CONFIRMED",
              confirmedAt: new Date(),
            },
          });
        }

        return;
      }

      let product: { id: string; workspaceId: string } | null = null;

      if (params.workspaceId && params.productId) {
        const candidate = await tx.product.findFirst({
          where: {
            id: params.productId,
            workspaceId: params.workspaceId,
            workspace: { deletionRequestedAt: null },
          },
          select: {
            id: true,
            workspaceId: true,
            price: true,
            currency: true,
          },
        });

        if (candidate) {
          try {
            await lockActiveWorkspace(tx, params.workspaceId);

            // Recheck after acquiring the lock.
            const currentProduct = await tx.product.findFirst({
              where: {
                id: params.productId,
                workspaceId: params.workspaceId,
                workspace: { deletionRequestedAt: null },
              },
              select: {
                id: true,
                workspaceId: true,
                price: true,
                currency: true,
              },
            });

            if (
              currentProduct &&
              currentProduct.price &&
              Math.round(Number(currentProduct.price) * 100) ===
                params.amountMinorUnits &&
              (currentProduct.currency ?? "NGN") === params.currency
            ) {
              product = {
                id: currentProduct.id,
                workspaceId: currentProduct.workspaceId,
              };
            }
          } catch (error) {
            if (!(error instanceof WorkspaceUnavailableError)) {
              throw error;
            }
            // The workspace is being deleted or no longer exists.
            // Keep the verified payment, but do not link it to that workspace.
          }
        }
      }

      await tx.purchase.create({
        data: {
          workspaceId: product?.workspaceId ?? null,
          productId: product?.id ?? null,
          provider: "PAYSTACK",
          providerReference: params.providerReference,
          amount: params.amountMinorUnits / 100,
          currency: params.currency,
          customerEmail: product ? params.customerEmail : null,
          status: "CONFIRMED",
          confirmedAt: new Date(),
        },
      });
    },
    {
      isolationLevel: "Serializable",
      timeout: 20000,
    }
  );
}
