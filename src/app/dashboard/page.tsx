import Link from "next/link";
import { requireWorkspace } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Card, EmptyState } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getSubscriptionAccess } from "@/lib/subscription";

export default async function DashboardOverviewPage() {
  const { userId, workspace } = await requireWorkspace();

  const [metaIntegration, productCount, campaignCount, conversationCount, confirmedPurchases] =
    await Promise.all([
      prisma.metaIntegration.findUnique({ where: { workspaceId: workspace.id } }),
      prisma.product.count({ where: { workspaceId: workspace.id } }),
      prisma.advertisingCampaign.count({ where: { workspaceId: workspace.id } }),
      prisma.conversation.count({ where: { workspaceId: workspace.id } }),
      prisma.purchase.aggregate({
        where: { workspaceId: workspace.id, status: "CONFIRMED" },
        _sum: { amount: true },
        _count: true,
      }),
    ]);

  const subscriptionAccess = await getSubscriptionAccess(userId);

  const metaConnected = metaIntegration?.status === "CONNECTED";
  const paymentsEnabled = process.env.ENABLE_PAYSTACK === "true";
  const hasActivity = productCount > 0 || campaignCount > 0 || conversationCount > 0;

  return (
    <div className="w-full max-w-4xl min-w-0">
      <h1 className="text-2xl font-semibold text-ink">Overview</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Your workspace at a glance. Figures only reflect real, confirmed activity.
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-4 sm:grid-cols-4">
        <Card className="min-w-0 p-4 sm:p-6">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Products</p>
          <p className="mt-2 text-2xl font-semibold text-ink">{productCount}</p>
        </Card>
        <Card className="min-w-0 p-4 sm:p-6">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Campaigns</p>
          <p className="mt-2 text-2xl font-semibold text-ink">{campaignCount}</p>
        </Card>
        <Card className="min-w-0 p-4 sm:p-6">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
            Conversations
          </p>
          <p className="mt-2 text-2xl font-semibold text-ink">{conversationCount}</p>
        </Card>
        <Card className="min-w-0 p-4 sm:p-6">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
            {paymentsEnabled ? "Verified sales" : "Payment tracking"}
          </p>
          <p className="mt-2 text-2xl font-semibold text-ink">
            {paymentsEnabled
              ? confirmedPurchases._count > 0
                ? `₦${Number(confirmedPurchases._sum.amount ?? 0).toLocaleString()}`
                : "—"
              : "Not configured"}
          </p>
        </Card>
      </div>

      <Card className="mt-5 p-4 sm:mt-6 sm:p-6">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
              Your subscription
            </p>
            <p className="mt-1 text-lg font-semibold text-ink">
              {subscriptionAccess.hasPremium ? "NOMAD Premium" : "NOMAD Free"}
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              {subscriptionAccess.hasPremium
                ? "Premium access is active on your account."
                : "Explore the available Premium features and subscription details."}
            </p>
          </div>
          <Link href="/dashboard/subscription">
            <Button variant="secondary">View subscription</Button>
          </Link>
        </div>
      </Card>

      {!metaConnected && (
        <Card className="mt-5 min-w-0 border-accent/30 bg-accent/5 p-4 sm:mt-6 sm:p-6">
          <p className="text-sm font-medium text-ink">Connect your Meta account to get started</p>
          <p className="mt-1 text-sm text-ink-muted">
            Advertising features are unavailable until you connect and select a Meta ad account.
          </p>
          <Link href="/dashboard/meta" className="mt-4 inline-block">
            <Button>Connect Meta</Button>
          </Link>
        </Card>
      )}

      {!hasActivity && (
        <div className="mt-6">
          <EmptyState
            title="Nothing here yet"
            description="Add your first product, then describe your advertising goal to Nomad to generate a campaign strategy."
            action={
              <Link href="/dashboard/products">
                <Button>Add a product</Button>
              </Link>
            }
          />
        </div>
      )}
    </div>
  );
}
