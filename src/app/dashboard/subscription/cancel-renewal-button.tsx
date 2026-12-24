"use client";

import { useFormStatus } from "react-dom";
import { cancelPremiumRenewal } from "./actions";
import { Button } from "@/components/ui/button";

function CancelButton() {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      variant="danger"
      disabled={pending}
      className="w-full sm:w-auto"
    >
      {pending ? "Canceling renewal..." : "Cancel renewal"}
    </Button>
  );
}

export function CancelRenewalButton() {
  async function handleSubmit() {
    if (
      !window.confirm(
        "Are you sure you want to stop your NOMAD Premium subscription from renewing? Your Premium access will remain available until the end of your paid period."
      )
    ) {
      return;
    }

    await cancelPremiumRenewal();
  }

  return (
    <form action={handleSubmit}>
      <CancelButton />
    </form>
  );
}
