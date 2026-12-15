import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  verifyWhatsAppSignature,
  extractInboundMessage,
  sendWhatsAppMessage,
  WhatsAppNotConfiguredError,
} from "@/lib/whatsapp/client";
import {
  generateSalesReply,
  upsertConversationMessage,
} from "@/lib/services/sales-agent-service";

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
  return NextResponse.json({ error: "Verification failed." }, { status: 403 });
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-hub-signature-256");

  try {
    if (!verifyWhatsAppSignature(rawBody, signature)) {
      return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
    }
  } catch (error) {
    if (error instanceof WhatsAppNotConfiguredError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    throw error;
  }

  const payload = JSON.parse(rawBody);
  const inbound = extractInboundMessage(payload);
  if (!inbound) return NextResponse.json({ received: true });

  // Single-tenant WhatsApp channel for this phase (see PROJECT_AUDIT.md §2):
  // the only workspace with an active product handles all inbound messages.
  const product = await prisma.product.findFirst({
    where: { status: "ACTIVE" },
    orderBy: { createdAt: "desc" },
    include: { faqs: true },
  });

  if (!product) {
    console.warn("[whatsapp-webhook] No active product configured; dropping inbound message.");
    return NextResponse.json({ received: true });
  }

  const { conversation } = await upsertConversationMessage({
    workspaceId: product.workspaceId,
    productId: product.id,
    customerPhone: inbound.fromPhone,
    direction: "INBOUND",
    sender: "CUSTOMER",
    body: inbound.text,
    whatsappMessageId: inbound.messageId,
  });

  if (conversation.status === "HUMAN_TAKEOVER" || conversation.status === "CLOSED") {
    return NextResponse.json({ received: true });
  }

  const history = await prisma.message.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: "asc" },
  });

  try {
    const reply = await generateSalesReply(
      {
        productName: product.name,
        productDescription: product.description,
        price: product.price ? Number(product.price) : undefined,
        currency: product.currency ?? undefined,
        checkoutUrl: product.checkoutUrl ?? undefined,
        faqs: product.faqs.map((f) => ({ question: f.question, answer: f.answer })),
      },
      history.map((m) => ({ sender: m.sender, body: m.body })),
      inbound.text
    );

    await sendWhatsAppMessage(inbound.fromPhone, reply);
    await upsertConversationMessage({
      workspaceId: product.workspaceId,
      productId: product.id,
      customerPhone: inbound.fromPhone,
      direction: "OUTBOUND",
      sender: "AI",
      body: reply,
    });
  } catch (error) {
    console.error("[whatsapp-webhook] Failed to generate/send AI reply", error);
  }

  return NextResponse.json({ received: true });
}
