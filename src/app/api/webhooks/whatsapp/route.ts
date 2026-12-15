import { NextResponse } from "next/server";

/** Meta's webhook subscription verification handshake. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (mode === "subscribe" && expectedToken && token === expectedToken) {
    return new NextResponse(challenge, { status: 200 });
  }

  return NextResponse.json(
    { error: "Verification failed." },
    { status: 403 }
  );
}

export async function POST() {
  return NextResponse.json(
    {
      error: "WhatsApp message processing is temporarily unavailable.",
      code: "WHATSAPP_TENANT_ROUTING_NOT_IMPLEMENTED",
    },
    { status: 503 }
  );
}
