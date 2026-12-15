import { requireWorkspace } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Card, EmptyState } from "@/components/ui/card";

export default async function AnalyticsPage() {
  const { workspace } = await requireWorkspace();

  const [insightTotals, purchaseTotals, campaignCount] = await Promise.all([
    prisma.campaignInsight.aggregate({
      where: { campaign: { workspaceId: workspace.id } },
      _sum: { spend: true, impressions: true, clicks: true, conversionValue: true },
    }),
    prisma.purchase.aggregate({
      where: { workspaceId: workspace.id, status: "CONFIRMED" },
      _sum: { amount: true },
      _count: true,
    }),
    prisma.advertisingCampaign.count({ where: { workspaceId: workspace.id } }),
  ]);

  const spend = Number(insightTotals._sum.spend ?? 0);
  const revenue = Number(purchaseTotals._sum.amount ?? 0);
  const hasSpendData = insightTotals._sum.spend !== null;
  const hasSalesData = purchaseTotals._count > 0;

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold text-ink">Analytics</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Verified figures only — ad spend comes from synced Meta insights, sales come from
        confirmed payment provider events.
      </p>

      {campaignCount === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No data yet"
            description="Analytics appear once you've published a campaign and synced performance, or recorded a confirmed sale."
          />
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Card>
            <p className="text-xs text-ink-muted">Ad spend</p>
            <p className="mt-1 text-xl font-semibold text-ink">
              {hasSpendData ? spend.toLocaleString() : "Not synced yet"}
            </p>
          </Card>
          <Card>
            <p className="text-xs text-ink-muted">Verified revenue</p>
            <p className="mt-1 text-xl font-semibold text-ink">
              {hasSalesData ? `₦${revenue.toLocaleString()}` : "No sales yet"}
            </p>
          </Card>
          <Card>
            <p className="text-xs text-ink-muted">Cost per acquisition</p>
            <p className="mt-1 text-xl font-semibold text-ink">
              {hasSpendData && hasSalesData
                ? `₦${(spend / purchaseTotals._count).toLocaleString()}`
                : "Not available"}
            </p>
          </Card>
        </div>
      )}
    </div>
  );
}
