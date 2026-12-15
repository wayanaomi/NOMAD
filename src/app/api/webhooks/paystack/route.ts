import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      error: "Paystack payment processing is not enabled.",
      code: "PAYSTACK_DISABLED",
    },
    { status: 503 }
  );
}
