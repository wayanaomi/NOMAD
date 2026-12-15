"use client";

import { useActionState } from "react";
import { startCheckoutAction, type CheckoutState } from "@/lib/actions/checkout-actions";
import { Input, Label, FieldError } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";

const initialState: CheckoutState = {};

export function CheckoutForm({ productId }: { productId: string }) {
  const [state, formAction] = useActionState(startCheckoutAction.bind(null, productId), initialState);

  return (
    <form action={formAction} className="mt-6 space-y-4">
      <div>
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" required />
      </div>
      <FieldError>{state.error}</FieldError>
      <SubmitButton className="w-full" pendingText="Redirecting to payment…">
        Pay now
      </SubmitButton>
    </form>
  );
}
