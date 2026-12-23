import { notFound } from "next/navigation";
import { requireWorkspace } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  takeOverConversationAction,
  releaseConversationToAIAction,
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

  return (
    <div className="w-full max-w-2xl min-w-0">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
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
            className={`max-w-[90%] break-words rounded-lg px-3 py-2 text-sm sm:max-w-[80%] sm:px-4 ${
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

      <Card className="mt-6 min-w-0 bg-surface p-4 sm:p-6">
        <p className="text-sm font-medium text-ink">
          WhatsApp messaging is currently unavailable.
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          Tenant-specific WhatsApp account connections and message routing
          must be completed before replies can be sent. No messages will be
          sent from this workspace yet.
        </p>
      </Card>
    </div>
  );
}
