import { getAIProvider } from "@/lib/ai";
import { prisma } from "@/lib/db";
import { lockActiveWorkspace } from "@/lib/services/workspace-lock";

export interface SalesAgentContext {
  productName: string;
  productDescription: string;
  price?: number;
  currency?: string;
  checkoutUrl?: string;
  faqs: Array<{ question: string; answer: string }>;
}

const SYSTEM_PROMPT = `You are the AI sales agent for a single product, replying to a customer on
WhatsApp on behalf of the seller.

Hard rules:
- Only use the product description, price, and FAQ answers given to you below. Never invent
  product claims, testimonials, guarantees, or discounts that are not explicitly provided.
- Never claim a payment has been received or confirmed — only a payment provider can do that.
- If asked something the provided information doesn't cover, say you're not sure and that the
  seller will follow up, rather than guessing.
- Be concise, warm, and helpful. When the customer shows buying intent, share the checkout link
  if one is provided.
- Reply in plain text only (this is a WhatsApp message, not markdown).`;

function buildContextBlock(context: SalesAgentContext): string {
  const faqBlock = context.faqs.length
    ? context.faqs.map((f) => `Q: ${f.question}\nA: ${f.answer}`).join("\n\n")
    : "(no FAQs provided)";

  return [
    `Product: ${context.productName}`,
    `Description: ${context.productDescription}`,
    context.price ? `Price: ${context.price} ${context.currency ?? ""}`.trim() : null,
    context.checkoutUrl ? `Checkout link: ${context.checkoutUrl}` : "(no checkout link yet)",
    `FAQs:\n${faqBlock}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export async function generateSalesReply(
  context: SalesAgentContext,
  conversationHistory: Array<{ sender: "CUSTOMER" | "AI" | "HUMAN"; body: string }>,
  newMessage: string
): Promise<string> {
  const provider = getAIProvider();

  const historyBlock = conversationHistory
    .slice(-10)
    .map((m) => `${m.sender}: ${m.body}`)
    .join("\n");

  const prompt = [
    buildContextBlock(context),
    historyBlock ? `Conversation so far:\n${historyBlock}` : null,
    `Customer's new message: ${newMessage}`,
    "Write only the reply to send back to the customer.",
  ]
    .filter(Boolean)
    .join("\n\n");

  return provider.generateText({ system: SYSTEM_PROMPT, prompt, temperature: 0.5 });
}

/** Records an inbound/outbound message and returns the conversation (creating it if new). */
export async function upsertConversationMessage(params: {
  workspaceId: string;
  productId?: string;
  customerPhone: string;
  direction: "INBOUND" | "OUTBOUND";
  sender: "CUSTOMER" | "AI" | "HUMAN";
  body: string;
  whatsappMessageId?: string;
}) {
  return prisma.$transaction(async (tx) => {
    await lockActiveWorkspace(tx, params.workspaceId);

    if (params.whatsappMessageId) {
      const existingMessage = await tx.message.findUnique({
        where: { whatsappMessageId: params.whatsappMessageId },
        include: { conversation: true },
      });

      if (existingMessage) {
        if (existingMessage.conversation.workspaceId !== params.workspaceId) {
          throw new Error("WhatsApp message ID is already associated with another workspace.");
        }

        return {
          conversation: existingMessage.conversation,
          message: existingMessage,
        };
      }
    }

    if (params.productId) {
      const product = await tx.product.findFirst({
        where: {
          id: params.productId,
          workspaceId: params.workspaceId,
        },
        select: { id: true },
      });

      if (!product) {
        throw new Error("Product not found in this workspace.");
      }
    }

    const conversation = await tx.conversation.upsert({
      where: {
        workspaceId_customerPhone: {
          workspaceId: params.workspaceId,
          customerPhone: params.customerPhone,
        },
      },
      create: {
        workspaceId: params.workspaceId,
        productId: params.productId,
        customerPhone: params.customerPhone,
        lastMessageAt: new Date(),
      },
      update: { lastMessageAt: new Date() },
    });

    const message = await tx.message.create({
      data: {
        conversationId: conversation.id,
        direction: params.direction,
        sender: params.sender,
        body: params.body,
        whatsappMessageId: params.whatsappMessageId,
      },
    });

    return { conversation, message };
  });
}
