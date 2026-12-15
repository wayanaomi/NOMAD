"use server";

import { revalidatePath } from "next/cache";
import { requireWorkspace } from "@/lib/session";
import { prisma } from "@/lib/db";
import { lockActiveWorkspace } from "@/lib/services/workspace-lock";

async function updateConversationStatus(
  workspaceId: string,
  conversationId: string,
  status: "HUMAN_TAKEOVER" | "AI_HANDLING"
) {
  await prisma.$transaction(async (tx) => {
    await lockActiveWorkspace(tx, workspaceId);

    const conversation = await tx.conversation.findFirst({
      where: { id: conversationId, workspaceId },
      select: { id: true },
    });

    if (!conversation) throw new Error("Conversation not found.");

    await tx.conversation.update({
      where: { id: conversation.id },
      data: { status },
    });
  });
}

export async function takeOverConversationAction(conversationId: string) {
  const { workspace } = await requireWorkspace();

  await updateConversationStatus(
    workspace.id,
    conversationId,
    "HUMAN_TAKEOVER"
  );

  revalidatePath(`/dashboard/conversations/${conversationId}`);
}

export async function releaseConversationToAIAction(conversationId: string) {
  const { workspace } = await requireWorkspace();

  await updateConversationStatus(
    workspace.id,
    conversationId,
    "AI_HANDLING"
  );

  revalidatePath(`/dashboard/conversations/${conversationId}`);
}

export async function sendHumanReplyAction(
  conversationId: string,
  formData: FormData
) {
  await requireWorkspace();

  const body = String(formData.get("body") ?? "").trim();
  if (!body) return;

  if (body.length > 4096) {
    throw new Error("Message exceeds the maximum allowed length.");
  }

  // Outbound WhatsApp is intentionally disabled until credentials,
  // phone-number routing and message handling are tenant-specific.
  throw new Error(
    "WhatsApp messaging is not available yet. Your message was not sent."
  );
}
