import { notFound } from "next/navigation";
import { requireWorkspace } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  takeOverConversationAction,
  releaseConversationToAIAction,
  sendHumanReplyAction,
} from "@/lib/actions/conversation-actions";

export default async function ConversationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { workspace } = await requireWorkspace();
  const { id } = await params;

  const conversation = await prisma.conversation.findFirst({
    where: { id, workspaceId: workspace.id },
    include: { messages: { orderBy: { createdAt: "asc" } }, product: true },
  });
  if (!conversation) notFound();

  const takeOver = takeOverConversationAction.bind(null, conversation.id);
  const release = releaseConversationToAIAction.bind(null, conversation.id);
  const sendReply = sendHumanReplyAction.bind(null, conversation.id);

  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-ink">{conversation.customerPhone}</h1>
          <p className="mt-1 text-sm text-ink-muted">{conversation.product?.name ?? "—"}</p>
        </div>
        {conversation.status === "HUMAN_TAKEOVER" ? (
          <form action={release}>
            <Button variant="secondary" type="submit">
              Release to AI
            </Button>
          </form>
        ) : (
          <form action={takeOver}>
            <Button variant="secondary" type="submit">
              Take over
            </Button>
          </form>
        )}
      </div>

      <div className="mt-6 space-y-3">
        {conversation.messages.map((message) => (
          <div
            key={message.id}
            className={`max-w-[80%] rounded-lg px-4 py-2 text-sm ${
              message.direction === "INBOUND"
                ? "bg-surface text-ink"
                : "ml-auto bg-ink text-paper"
            }`}
          >
            <p className="mb-1 text-[10px] uppercase tracking-wide opacity-60">
              {message.sender}
            </p>
            {message.body}
          </div>
        ))}
      </div>

      <form action={sendReply} className="mt-6 flex gap-2">
        <Input name="body" placeholder="Send a message as yourself…" />
        <Button type="submit">Send</Button>
      </form>

      <Card className="mt-6 bg-surface">
        <p className="text-xs text-ink-muted">
          Sending a reply here requires WhatsApp Business Platform credentials to be configured
          (WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID).
        </p>
      </Card>
    </div>
  );
}
