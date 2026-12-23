import Link from "next/link";
import { requireWorkspace } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Card, EmptyState, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default async function CampaignsPage() {
  const { workspace } = await requireWorkspace();
  const campaigns = await prisma.advertisingCampaign.findMany({
    where: { workspaceId: workspace.id },
    orderBy: { createdAt: "desc" },
    include: { product: true },
  });

  return (
    <div className="w-full max-w-3xl min-w-0">
      <div className="flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Campaigns</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Every campaign starts as a draft you review and approve — nothing publishes without
            your explicit confirmation.
          </p>
        </div>
        <Link href="/dashboard/products">
          <Button>Start from a product</Button>
        </Link>
      </div>

      {campaigns.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No campaigns yet"
            description="Open a product and describe your advertising goal to generate an AI strategy."
          />
        </div>
      ) : (
        <div className="mt-8 space-y-3">
          {campaigns.map((campaign) => (
            <Link key={campaign.id} href={`/dashboard/campaigns/${campaign.id}`}>
              <Card className="flex min-w-0 flex-wrap items-center justify-between gap-3 hover:border-ink/30">
                <div>
                  <p className="text-sm font-medium text-ink">{campaign.name}</p>
                  <p className="text-xs text-ink-muted">{campaign.product.name}</p>
                </div>
                <Badge>{campaign.status}</Badge>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
