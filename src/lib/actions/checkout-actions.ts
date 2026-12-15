"use server";

import { redirect } from "next/navigation";
import { initializeProductCheckout } from "@/lib/services/checkout-service";
import { PaymentsNotConfiguredError } from "@/lib/payments/paystack";

export interface CheckoutState {
  error?: string;
}

export async function startCheckoutAction(
  productId: string,
  _prevState: CheckoutState,
  formData: FormData
): Promise<CheckoutState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email || !email.includes("@")) {
    return { error: "Enter a valid email address." };
  }

  let authorizationUrl: string;
  try {
    const result = await initializeProductCheckout(productId, email);
    authorizationUrl = result.authorizationUrl;
  } catch (error) {
    if (error instanceof PaymentsNotConfiguredError) {
      return { error: "Checkout isn't available yet. Please contact the seller directly." };
    }
    return {
      error: error instanceof Error ? error.message : "Could not start checkout. Please try again.",
    };
  }

  redirect(authorizationUrl);
}
