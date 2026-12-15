import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";
import {
  createMetaCampaign,
  createMetaAdSet,
  updateMetaCampaignStatus,
  getCampaignInsights,
} from "@/lib/meta/client";
import type { CampaignStrategy } from "@/lib/ai/schemas";

export class CampaignAuthorizationError extends Error {
  constructor() {
    super("You do not have access to this campaign.");
    this.name = "CampaignAuthorizationError";
  }
}

interface CreateDraftCampaignInput {
  workspaceId: string;
  productId: string;
  metaAdAccountId: string;
  name: string;
  strategy: CampaignStrategy;
}

/** Persists the AI-reviewed strategy as a DRAFT campaign — nothing is sent to Meta yet. */
export async function createDraftCampaign(input: CreateDraftCampaignInput) {
  const adAccount = await prisma.metaAdAccount.findFirst({
    where: { id: input.metaAdAccountId, metaIntegration: { workspaceId: input.workspaceId } },
  });
  if (!adAccount) throw new CampaignAuthorizationError();

  const campaign = await prisma.advertisingCampaign.create({
    data: {
      workspaceId: input.workspaceId,
      productId: input.productId,
      metaAdAccountId: adAccount.id,
      name: input.name,
      objective: input.strategy.objective,
      currency: input.strategy.budgetRecommendation.currency,
      dailyBudget: input.strategy.budgetRecommendation.dailyBudget,
      status: "DRAFT",
      idempotencyKey: randomUUID(),
      adSets: {
        create: {
          name: `${input.name} — Ad Set 1`,
          targeting: {
            locations: input.strategy.audience.locations,
            ageMin: input.strategy.audience.ageMin,
            ageMax: input.strategy.audience.ageMax,
            interests: input.strategy.audience.interests,
            behaviors: input.strategy.audience.behaviors,
            exclusions: input.strategy.audience.exclusions,
          },
          optimizationGoal: input.strategy.performanceGoal,
          billingEvent: "IMPRESSIONS",
          dailyBudget: input.strategy.budgetRecommendation.dailyBudget,
          status: "DRAFT",
          creatives: {
            create: input.strategy.adCopyVariations.map((variation) => ({
              type: "IMAGE" as const,
              headline: variation.headline,
              primaryText: variation.primaryText,
              description: variation.description,
              callToAction: variation.callToAction,
              generatedBy: "AI" as const,
            })),
          },
        },
      },
    },
    include: { adSets: { include: { creatives: true } } },
  });

  return campaign;
}

export async function approveCampaign(workspaceId: string, campaignId: string, userId: string) {
  const campaign = await prisma.advertisingCampaign.findFirst({
    where: { id: campaignId, workspaceId },
  });
  if (!campaign) throw new CampaignAuthorizationError();
  if (campaign.status !== "DRAFT") {
    throw new Error(`Campaign cannot be approved from status ${campaign.status}.`);
  }

  await prisma.advertisingCampaign.update({
    where: { id: campaignId },
    data: { status: "APPROVED", approvedAt: new Date(), approvedByUserId: userId },
  });

  await prisma.auditLog.create({
    data: {
      workspaceId,
      userId,
      action: "CAMPAIGN_APPROVED",
      entityType: "AdvertisingCampaign",
      entityId: campaignId,
    },
  });
}

/** Publishes an approved campaign to Meta. Idempotent on idempotencyKey. */
export async function publishCampaign(workspaceId: string, campaignId: string) {
  const campaign = await prisma.advertisingCampaign.findFirst({
    where: { id: campaignId, workspaceId },
    include: {
      adAccount: { include: { metaIntegration: true } },
      adSets: { include: { creatives: true } },
    },
  });
  if (!campaign) throw new CampaignAuthorizationError();

  if (campaign.metaCampaignId) {
    // Already published — idempotent no-op, never a duplicate submission.
    return campaign;
  }
  if (campaign.status !== "APPROVED") {
    throw new Error(`Campaign must be APPROVED before publishing (current: ${campaign.status}).`);
  }

  await prisma.advertisingCampaign.update({
    where: { id: campaignId },
    data: { status: "PUBLISHING" },
  });

  try {
    const accessToken = decryptSecret(campaign.adAccount.metaIntegration.accessTokenCiphertext);

    const metaCampaign = await createMetaCampaign(accessToken, {
      adAccountId: campaign.adAccount.metaAdAccountId,
      name: campaign.name,
      objective: campaign.objective,
      status: "PAUSED", // Created paused; the user explicitly resumes/activates after review.
    });

    for (const adSet of campaign.adSets) {
      const metaAdSet = await createMetaAdSet(accessToken, {
        adAccountId: campaign.adAccount.metaAdAccountId,
        campaignId: metaCampaign.id,
        name: adSet.name,
        dailyBudgetMinorUnits: Math.round(Number(adSet.dailyBudget ?? 0) * 100),
        billingEvent: adSet.billingEvent,
        optimizationGoal: adSet.optimizationGoal,
        targeting: adSet.targeting as Record<string, unknown>,
        status: "PAUSED",
      });
      await prisma.campaignAdSet.update({
        where: { id: adSet.id },
        data: { metaAdSetId: metaAdSet.id, status: "PAUSED" },
      });
    }

    const updated = await prisma.advertisingCampaign.update({
      where: { id: campaignId },
      data: {
        metaCampaignId: metaCampaign.id,
        status: "PAUSED",
        publishedAt: new Date(),
        lastError: null,
      },
    });

    await prisma.auditLog.create({
      data: {
        workspaceId,
        action: "CAMPAIGN_PUBLISHED",
        entityType: "AdvertisingCampaign",
        entityId: campaignId,
        metadata: { metaCampaignId: metaCampaign.id },
      },
    });

    return updated;
  } catch (error) {
    await prisma.advertisingCampaign.update({
      where: { id: campaignId },
      data: {
        status: "FAILED",
        lastError: error instanceof Error ? error.message : "Unknown publish error.",
      },
    });
    throw error;
  }
}

export async function setCampaignActive(
  workspaceId: string,
  campaignId: string,
  active: boolean
) {
  const campaign = await prisma.advertisingCampaign.findFirst({
    where: { id: campaignId, workspaceId },
    include: { adAccount: { include: { metaIntegration: true } } },
  });
  if (!campaign) throw new CampaignAuthorizationError();
  if (!campaign.metaCampaignId) {
    throw new Error("Campaign has not been published to Meta yet.");
  }

  const accessToken = decryptSecret(campaign.adAccount.metaIntegration.accessTokenCiphertext);
  await updateMetaCampaignStatus(
    accessToken,
    campaign.metaCampaignId,
    active ? "ACTIVE" : "PAUSED"
  );

  await prisma.advertisingCampaign.update({
    where: { id: campaignId },
    data: { status: active ? "ACTIVE" : "PAUSED" },
  });

  await prisma.auditLog.create({
    data: {
      workspaceId,
      action: active ? "CAMPAIGN_RESUMED" : "CAMPAIGN_PAUSED",
      entityType: "AdvertisingCampaign",
      entityId: campaignId,
    },
  });
}

/** Pulls real daily insights from Meta and stores them — never fabricated. */
export async function syncCampaignInsights(workspaceId: string, campaignId: string) {
  const campaign = await prisma.advertisingCampaign.findFirst({
    where: { id: campaignId, workspaceId },
    include: { adAccount: { include: { metaIntegration: true } } },
  });
  if (!campaign) throw new CampaignAuthorizationError();
  if (!campaign.metaCampaignId) return;

  const accessToken = decryptSecret(campaign.adAccount.metaIntegration.accessTokenCiphertext);
  const since = campaign.startDate ?? campaign.createdAt;
  const until = new Date();

  const insights = await getCampaignInsights(
    accessToken,
    campaign.metaCampaignId,
    since.toISOString().slice(0, 10),
    until.toISOString().slice(0, 10)
  );

  for (const row of insights) {
    const conversions = row.actions?.find((a) => a.action_type === "purchase")?.value;
    const conversionValue = row.action_values?.find((a) => a.action_type === "purchase")?.value;

    await prisma.campaignInsight.upsert({
      where: { campaignId_date: { campaignId, date: new Date(row.date_start) } },
      create: {
        campaignId,
        date: new Date(row.date_start),
        impressions: row.impressions ? BigInt(row.impressions) : null,
        reach: row.reach ? BigInt(row.reach) : null,
        clicks: row.clicks ? BigInt(row.clicks) : null,
        linkClicks: row.inline_link_clicks ? BigInt(row.inline_link_clicks) : null,
        spend: row.spend ? Number(row.spend) : null,
        ctr: row.ctr ? Number(row.ctr) : null,
        cpc: row.cpc ? Number(row.cpc) : null,
        cpm: row.cpm ? Number(row.cpm) : null,
        frequency: row.frequency ? Number(row.frequency) : null,
        conversions: conversions ? BigInt(conversions) : null,
        conversionValue: conversionValue ? Number(conversionValue) : null,
        raw: row as object,
      },
      update: {
        impressions: row.impressions ? BigInt(row.impressions) : null,
        reach: row.reach ? BigInt(row.reach) : null,
        clicks: row.clicks ? BigInt(row.clicks) : null,
        linkClicks: row.inline_link_clicks ? BigInt(row.inline_link_clicks) : null,
        spend: row.spend ? Number(row.spend) : null,
        ctr: row.ctr ? Number(row.ctr) : null,
        cpc: row.cpc ? Number(row.cpc) : null,
        cpm: row.cpm ? Number(row.cpm) : null,
        frequency: row.frequency ? Number(row.frequency) : null,
        conversions: conversions ? BigInt(conversions) : null,
        conversionValue: conversionValue ? Number(conversionValue) : null,
        raw: row as object,
        syncedAt: new Date(),
      },
    });
  }

  await prisma.advertisingCampaign.update({
    where: { id: campaignId },
    data: { lastSyncedAt: new Date() },
  });
}
