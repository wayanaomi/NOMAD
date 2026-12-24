"use client";

import { useFormStatus } from "react-dom";
import { startPremiumCheckout } from "./actions";
import { Button } from "@/components/ui/button";

function CheckoutButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" disabled={pending} className="w-full sm:w-auto">
      {pending ? "Connecting to Paystack..." : "Upgrade to Premium"}
    </Button>
  );
}

export function UpgradeButton() {
  return (
    <form action={startPremiumCheckout}>
      <CheckoutButton />
    </form>
  );
}
