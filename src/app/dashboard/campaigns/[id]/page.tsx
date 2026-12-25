import { notFound } from "next/navigation";
import { requireWorkspace } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Card, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  approveCampaignAction,
  publishCampaignAction,
  setCampaignActiveAction,
  syncInsightsAction,
  updateCreativeImageAction,
} from "@/lib/actions/campaign-actions";

export default async function CampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { workspace } = await requireWorkspace();
  const { id } = await params;

  const campaign = await prisma.advertisingCampaign.findFirst({
    where: { id, workspaceId: workspace.id },
    include: {
      product: true,
      adAccount: true,
      adSets: { include: { creatives: true } },
      insights: { orderBy: { date: "desc" }, take: 14 },
    },
  });
  if (!campaign) notFound();

  const approve = approveCampaignAction.bind(null, campaign.id);
  const publish = publishCampaignAction.bind(null, campaign.id);
  const pause = setCampaignActiveAction.bind(null, campaign.id, false);
  const resume = setCampaignActiveAction.bind(null, campaign.id, true);
  const syncInsights = syncInsightsAction.bind(null, campaign.id);
  const metaPublishingEnabled = process.env.ENABLE_META_PUBLISHING === "true";

  const totals = campaign.insights.reduce(
    (acc, row) => ({
      spend: acc.spend + Number(row.spend ?? 0),
      impressions: acc.impressions + Number(row.impressions ?? 0),
      clicks: acc.clicks + Number(row.clicks ?? 0),
    }),
    { spend: 0, impressions: 0, clicks: 0 }
  );

  return (
    <div className="w-full max-w-3xl min-w-0">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-ink">{campaign.name}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {campaign.product.name} · {campaign.adAccount.name}
          </p>
        </div>
        <Badge tone={campaign.status === "FAILED" ? "danger" : "default"}>{campaign.status}</Badge>
      </div>

      {campaign.lastError && (
        <p className="mt-4 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
          {campaign.lastError}
        </p>
      )}

      <Card className="mt-6 min-w-0 p-4 sm:p-6">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
          Objective &amp; budget
        </p>
        <p className="mt-1 text-sm text-ink">{campaign.objective}</p>
        <p className="mt-1 text-sm text-ink-muted">
          {campaign.dailyBudget ? `${campaign.dailyBudget} ${campaign.currency}/day` : "—"}
        </p>
      </Card>

      <div className="mt-6">
        <h2 className="text-sm font-semibold text-ink">Ad sets &amp; creatives</h2>
        <div className="mt-3 space-y-3">
          {campaign.adSets.map((adSet) => (
            <Card key={adSet.id}>
              <p className="text-sm font-medium text-ink">{adSet.name}</p>
              <p className="text-xs text-ink-muted">
                {adSet.optimizationGoal} · {adSet.dailyBudget ? `${adSet.dailyBudget} ${campaign.currency}/day` : "—"}
              </p>
              <div className="mt-3 space-y-2">
                {adSet.creatives.map((creative) => (
                  <div key={creative.id} className="rounded-md border border-border p-3">
                    <p className="text-sm font-semibold text-ink">{creative.headline}</p>
                    <p className="text-sm text-ink-muted">{creative.primaryText}</p>
                    <p className="mt-1 text-xs text-ink-muted">CTA: {creative.callToAction}</p>
                    {creative.mediaUrl && (
                      <p className="mt-1 break-all text-xs text-ink-muted">Image: {creative.mediaUrl}</p>
                    )}
                    {(campaign.status === "DRAFT" || campaign.status === "APPROVED" || campaign.status === "FAILED") && (
                      <form action={updateCreativeImageAction.bind(null, creative.id)} className="mt-3 flex flex-col gap-2 sm:flex-row">
                        <label className="sr-only" htmlFor={`creative-image-${creative.id}`}>Creative image URL</label>
                        <input
                          id={`creative-image-${creative.id}`}
                          name="imageUrl"
                          type="url"
                          defaultValue={creative.mediaUrl ?? ""}
                          placeholder="https://your-public-image-url.jpg"
                          className="min-w-0 flex-1 rounded-md border border-border bg-paper px-3 py-2 text-sm text-ink"
                        />
                        <Button type="submit" variant="secondary">Save image</Button>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      </div>

      <div className="mt-6 flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        {campaign.status === "DRAFT" && (
          <form action={approve}>
            <Button type="submit">Approve campaign</Button>
          </form>
        )}
        {metaPublishingEnabled && campaign.status === "APPROVED" && (
          <form action={publish}>
            <Button type="submit">Publish to Meta</Button>
          </form>
        )}
        {metaPublishingEnabled && campaign.metaCampaignId && campaign.status === "PAUSED" && (
          <form action={resume}>
            <Button type="submit">Resume on Meta</Button>
          </form>
        )}
        {metaPublishingEnabled && campaign.metaCampaignId && campaign.status === "ACTIVE" && (
          <form action={pause}>
            <Button variant="secondary" type="submit">
              Pause on Meta
            </Button>
          </form>
        )}
        {metaPublishingEnabled && campaign.metaCampaignId && (
          <form action={syncInsights}>
            <Button variant="secondary" type="submit">
              Sync performance
            </Button>
          </form>
        )}
        {!metaPublishingEnabled && (
          <p className="w-full rounded-md border border-border bg-surface-muted p-3 text-sm text-ink-muted">
            Live Meta publishing and performance syncing are currently disabled.
            Your campaign strategy and approval are preserved.
          </p>
        )}
      </div>

      <div className="mt-10">
        <h2 className="text-sm font-semibold text-ink">Performance (last 14 synced days)</h2>
        {campaign.insights.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">
            No performance data is available yet. Performance syncing requires the Meta publishing integration to be enabled.
          </p>
        ) : (
          <>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
              <Card>
                <p className="text-xs text-ink-muted">Spend</p>
                <p className="mt-1 text-lg font-semibold text-ink">
                  {totals.spend.toLocaleString()} {campaign.currency}
                </p>
              </Card>
              <Card>
                <p className="text-xs text-ink-muted">Impressions</p>
                <p className="mt-1 text-lg font-semibold text-ink">
                  {totals.impressions.toLocaleString()}
                </p>
              </Card>
              <Card>
                <p className="text-xs text-ink-muted">Clicks</p>
                <p className="mt-1 text-lg font-semibold text-ink">
                  {totals.clicks.toLocaleString()}
                </p>
              </Card>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
