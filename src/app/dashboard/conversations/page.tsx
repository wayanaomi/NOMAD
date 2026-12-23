import Link from "next/link";
import { requireWorkspace } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Card, EmptyState, Badge } from "@/components/ui/card";

export default async function ConversationsPage() {
  const { workspace } = await requireWorkspace();
  const conversations = await prisma.conversation.findMany({
    where: { workspaceId: workspace.id },
    orderBy: { lastMessageAt: "desc" },
    include: { product: true },
  });

  return (
    <div className="w-full max-w-3xl min-w-0">
      <h1 className="text-2xl font-semibold text-ink">Conversations</h1>
      <p className="mt-1 text-sm text-ink-muted">
        WhatsApp conversations handled by the AI sales agent. Take over any conversation at any
        time.
      </p>

      {conversations.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No conversations yet"
            description="Once customers message your connected WhatsApp number, conversations will appear here."
          />
        </div>
      ) : (
        <div className="mt-8 space-y-3">
          {conversations.map((conversation) => (
            <Link key={conversation.id} href={`/dashboard/conversations/${conversation.id}`}>
              <Card className="flex min-w-0 flex-col items-start justify-between gap-3 sm:flex-row sm:items-center hover:border-ink/30">
                <div>
                  <p className="text-sm font-medium text-ink">{conversation.customerPhone}</p>
                  <p className="text-xs text-ink-muted">{conversation.product?.name ?? "—"}</p>
                </div>
                <Badge tone={conversation.status === "HUMAN_TAKEOVER" ? "warning" : "default"}>
                  {conversation.status.replace("_", " ")}
                </Badge>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
