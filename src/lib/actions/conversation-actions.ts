"use server";

import { revalidatePath } from "next/cache";
import { requireWorkspace } from "@/lib/session";
import { prisma } from "@/lib/db";
import { sendWhatsAppMessage } from "@/lib/whatsapp/client";

export async function takeOverConversationAction(conversationId: string) {
  const { workspace } = await requireWorkspace();
  await prisma.conversation.updateMany({
    where: { id: conversationId, workspaceId: workspace.id },
    data: { status: "HUMAN_TAKEOVER" },
  });
  revalidatePath(`/dashboard/conversations/${conversationId}`);
}

export async function releaseConversationToAIAction(conversationId: string) {
  const { workspace } = await requireWorkspace();
  await prisma.conversation.updateMany({
    where: { id: conversationId, workspaceId: workspace.id },
    data: { status: "AI_HANDLING" },
  });
  revalidatePath(`/dashboard/conversations/${conversationId}`);
}

export async function sendHumanReplyAction(conversationId: string, formData: FormData) {
  const { workspace } = await requireWorkspace();
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, workspaceId: workspace.id },
  });
  if (!conversation) throw new Error("Conversation not found.");

  const body = String(formData.get("body") ?? "").trim();
  if (!body) return;

  await sendWhatsAppMessage(conversation.customerPhone, body);
  await prisma.message.create({
    data: { conversationId, direction: "OUTBOUND", sender: "HUMAN", body },
  });
  revalidatePath(`/dashboard/conversations/${conversationId}`);
}
