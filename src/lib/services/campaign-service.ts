import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db";
import { lockActiveWorkspace } from "@/lib/services/workspace-lock";
import { getDecryptedToken, getSelectedMetaPageToken } from "@/lib/services/meta-service";
import {
  createMetaCampaign,
  createMetaAdSet,
  updateMetaCampaignStatus,
  getCampaignInsights,
  createMetaAdCreative,
  createMetaAd,
} from "@/lib/meta/client";
import type { CampaignStrategy } from "@/lib/ai/schemas";
import { resolveMetaAudienceTargeting } from "@/lib/meta/targeting";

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
  return prisma.$transaction(async (tx) => {
    await lockActiveWorkspace(tx, input.workspaceId);

    const adAccount = await tx.metaAdAccount.findFirst({
      where: {
        id: input.metaAdAccountId,
        metaIntegration: { workspaceId: input.workspaceId },
      },
    });

    if (!adAccount) throw new CampaignAuthorizationError();

    const product = await tx.product.findFirst({
      where: {
        id: input.productId,
        workspaceId: input.workspaceId,
      },
      select: { id: true, imageUrl: true },
    });

    if (!product) throw new CampaignAuthorizationError();

    return tx.advertisingCampaign.create({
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
                mediaUrl: product.imageUrl,
                generatedBy: "AI" as const,
              })),
            },
          },
        },
      },
      include: { adSets: { include: { creatives: true } } },
    });
  });
}

export async function approveCampaign(
  workspaceId: string,
  campaignId: string,
  userId: string
) {
  await prisma.$transaction(async (tx) => {
    await lockActiveWorkspace(tx, workspaceId);

    const campaign = await tx.advertisingCampaign.findFirst({
      where: { id: campaignId, workspaceId },
    });

    if (!campaign) throw new CampaignAuthorizationError();

    if (campaign.status !== "DRAFT") {
      throw new Error(
        `Campaign cannot be approved from status ${campaign.status}.`
      );
    }

    await tx.advertisingCampaign.update({
      where: { id: campaignId },
      data: {
        status: "APPROVED",
        approvedAt: new Date(),
        approvedByUserId: userId,
      },
    });

    await tx.auditLog.create({
      data: {
        workspaceId,
        userId,
        action: "CAMPAIGN_APPROVED",
        entityType: "AdvertisingCampaign",
        entityId: campaignId,
      },
    });
  });
}

export async function publishCampaign(workspaceId: string, campaignId: string) {
  if (process.env.ENABLE_META_PUBLISHING !== "true") {
    throw new Error(
      "Live Meta publishing is currently disabled. Campaign preparation and approval remain available."
    );
  }

  const campaign = await prisma.advertisingCampaign.findFirst({
    where: { id: campaignId, workspaceId },
    include: {
      adAccount: { include: { metaIntegration: true } },
      product: true,
      adSets: { include: { creatives: true } },
    },
  });

  if (!campaign) throw new CampaignAuthorizationError();

  // A fully published campaign is already complete.
  if (campaign.status === "PAUSED" && campaign.metaCampaignId) {
    if (campaign.adSets.every((adSet) => adSet.metaAdSetId && adSet.creatives.every((creative) => creative.metaCreativeId && creative.metaAdId))) {
      return campaign;
    }

    throw new Error(
      "Campaign is marked as published, but one or more ad sets have no Meta ID. Manual reconciliation is required."
    );
  }

  // Only a fresh approval or a failed operation with a known remote campaign
  // can enter recovery. Never retry an unknown remote creation.
  if (campaign.status !== "APPROVED" && campaign.status !== "FAILED") {
    throw new Error(
      `Campaign cannot be published or recovered from status ${campaign.status}.`
    );
  }

  if (campaign.status === "FAILED" && !campaign.metaCampaignId) {
    throw new Error(
      "Publishing failed before the Meta campaign ID was saved. Automatic retry is blocked to avoid creating a duplicate campaign. Manual reconciliation is required."
    );
  }

  // Lock the workspace and claim publishing atomically.
  const claim = await prisma.$transaction(async (tx) => {
    await lockActiveWorkspace(tx, workspaceId);

    return tx.advertisingCampaign.updateMany({
      where: {
        id: campaignId,
        workspaceId,
        status: campaign.status,
        ...(campaign.status === "FAILED"
          ? { metaCampaignId: { not: null } }
          : {}),
      },
      data: { status: "PUBLISHING", lastError: null },
    });
  });

  if (claim.count !== 1) {
    throw new Error(
      "Another publishing operation may already be running. Refresh the campaign and try again."
    );
  }

  let metaCampaignId = campaign.metaCampaignId;

  try {
    const accessToken = await getDecryptedToken(workspaceId);
    const selectedPage = await getSelectedMetaPageToken(workspaceId);
    if (!campaign.product.checkoutUrl) throw new Error("Add a product checkout URL before publishing ads.");
    if (!campaign.adSets.length) throw new Error("Campaign has no ad sets.");
    const resolvedTargetingByAdSet = new Map<string, Record<string, unknown>>();
    for (const adSet of campaign.adSets) {
      const storedTargeting = adSet.targeting as Record<string, unknown>;
      const resolvedTargeting = storedTargeting.geo_locations
        ? storedTargeting
        : await resolveMetaAudienceTargeting(accessToken, {
            locations: Array.isArray(storedTargeting.locations) ? storedTargeting.locations.map(String) : [],
            ageMin: typeof storedTargeting.ageMin === "number" ? storedTargeting.ageMin : undefined,
            ageMax: typeof storedTargeting.ageMax === "number" ? storedTargeting.ageMax : undefined,
            interests: Array.isArray(storedTargeting.interests) ? storedTargeting.interests.map(String) : [],
            behaviors: Array.isArray(storedTargeting.behaviors) ? storedTargeting.behaviors.map(String) : [],
            exclusions: Array.isArray(storedTargeting.exclusions) ? storedTargeting.exclusions.map(String) : [],
          });
      resolvedTargetingByAdSet.set(adSet.id, resolvedTargeting);
      if (!resolvedTargeting.geo_locations || typeof resolvedTargeting.geo_locations !== "object") {
        throw new Error("Meta audience targeting could not be resolved. Review the location, interests and behaviors before publishing.");
      }
      await prisma.campaignAdSet.update({
        where: { id: adSet.id },
        data: { targeting: resolvedTargeting as object },
      });
      if (!adSet.dailyBudget || Number(adSet.dailyBudget) <= 0) throw new Error("Every ad set must have a positive daily budget.");
      if (!adSet.creatives.length) throw new Error("Every ad set must contain at least one creative.");
      for (const creative of adSet.creatives) {
        if (!creative.mediaUrl) throw new Error(`Creative \"${creative.headline}\" has no image. Add a product image or set an image for this variation.`);
        if (!/^https:\/\//i.test(creative.mediaUrl)) throw new Error("Ad images must use a public HTTPS URL.");
      }
    }

    // Create the remote campaign only when no confirmed Meta ID exists.
    if (!metaCampaignId) {
      const metaCampaign = await createMetaCampaign(accessToken, {
        adAccountId: campaign.adAccount.metaAdAccountId,
        name: campaign.name,
        objective: campaign.objective,
        status: "PAUSED",
      });

      metaCampaignId = metaCampaign.id;

      // Persist immediately, before creating any dependent resources.
      await prisma.$transaction(async (tx) => {
        await lockActiveWorkspace(tx, workspaceId);

        const saved = await tx.advertisingCampaign.updateMany({
          where: {
            id: campaignId,
            workspaceId,
            status: "PUBLISHING",
          },
          data: { metaCampaignId },
        });

        if (saved.count !== 1) {
          throw new Error("Could not safely save the Meta campaign ID.");
        }
      });
    }

    for (const adSet of campaign.adSets) {
      // Previously created ad sets are retained and never recreated.
      if (adSet.metaAdSetId) continue;

      if (!metaCampaignId) {
        throw new Error("Meta campaign ID is unavailable during publishing.");
      }

      const metaAdSet = await createMetaAdSet(accessToken, {
        adAccountId: campaign.adAccount.metaAdAccountId,
        campaignId: metaCampaignId,
        name: adSet.name,
        dailyBudgetMinorUnits: Math.round(Number(adSet.dailyBudget ?? 0) * 100),
        billingEvent: adSet.billingEvent,
        optimizationGoal: adSet.optimizationGoal,
        targeting: resolvedTargetingByAdSet.get(adSet.id) ?? (adSet.targeting as Record<string, unknown>),
        status: "PAUSED",
      });

      // Persist each ad set ID immediately after Meta confirms creation.
      await prisma.$transaction(async (tx) => {
        await lockActiveWorkspace(tx, workspaceId);

        const saved = await tx.campaignAdSet.updateMany({
          where: {
            id: adSet.id,
            campaignId,
            campaign: { workspaceId },
          },
          data: { metaAdSetId: metaAdSet.id, status: "PAUSED" },
        });

        if (saved.count !== 1) {
          throw new Error("Could not safely save the Meta ad-set ID.");
        }
      });
    }


    // Reload persisted Meta IDs after creating ad sets. The original campaign
    // object is a snapshot and does not receive IDs written by the loop above.
    const persistedAdSets = await prisma.campaignAdSet.findMany({
      where: { campaignId },
      include: { creatives: true },
      orderBy: { createdAt: "asc" },
    });

    for (const adSet of persistedAdSets) {
      if (!adSet.metaAdSetId) throw new Error("Ad set creation is incomplete; reconcile before continuing.");
      for (const creative of adSet.creatives) {
        if (creative.metaCreativeId && creative.metaAdId) continue;
        if (creative.metaCreativeId && !creative.metaAdId) throw new Error("A creative exists in Meta but its ad ID is missing. Manual reconciliation is required; refusing to create a duplicate ad.");
        const metaCreative = await createMetaAdCreative(selectedPage.token, {
          adAccountId: campaign.adAccount.metaAdAccountId,
          name: `${campaign.name} - ${creative.headline}`.slice(0, 200),
          pageId: selectedPage.pageId,
          imageUrl: creative.mediaUrl!,
          link: campaign.product.checkoutUrl!,
          message: creative.primaryText,
          headline: creative.headline,
          description: creative.description ?? undefined,
          callToAction: creative.callToAction.toUpperCase().replace(/[^A-Z_]/g, "_").slice(0, 40),
        });
        await prisma.campaignCreative.update({ where: { id: creative.id }, data: { metaCreativeId: metaCreative.id } });
        const metaAd = await createMetaAd(accessToken, { adAccountId: campaign.adAccount.metaAdAccountId, adSetId: adSet.metaAdSetId!, creativeId: metaCreative.id, name: `${campaign.name} - ${creative.headline}`.slice(0, 200) });
        await prisma.campaignCreative.update({ where: { id: creative.id }, data: { metaAdId: metaAd.id } });
        const existingAd = await prisma.advertisement.findFirst({
          where: { creativeId: creative.id },
          select: { id: true },
        });
        if (existingAd) {
          await prisma.advertisement.update({
            where: { id: existingAd.id },
            data: { metaAdId: metaAd.id, status: "PAUSED" },
          });
        } else {
          await prisma.advertisement.create({
            data: {
              adSetId: adSet.id,
              creativeId: creative.id,
              metaAdId: metaAd.id,
              name: `${campaign.name} - ${creative.headline}`.slice(0, 200),
              status: "PAUSED",
            },
          });
        }
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      await lockActiveWorkspace(tx, workspaceId);

      const saved = await tx.advertisingCampaign.updateMany({
        where: {
          id: campaignId,
          workspaceId,
          status: "PUBLISHING",
        },
        data: {
          metaCampaignId,
          status: "PAUSED",
          publishedAt: campaign.publishedAt ?? new Date(),
          lastError: null,
        },
      });

      if (saved.count !== 1) {
        throw new Error("Could not safely finalize the published campaign.");
      }

      const finalized = await tx.advertisingCampaign.findFirst({
        where: { id: campaignId, workspaceId },
      });

      if (!finalized) {
        throw new CampaignAuthorizationError();
      }

      await tx.auditLog.create({
        data: {
          workspaceId,
          action: "CAMPAIGN_PUBLISHED",
          entityType: "AdvertisingCampaign",
          entityId: campaignId,
          metadata: {
            metaCampaignId,
            recovered: campaign.status === "FAILED",
          },
        },
      });

      return finalized;
    });

    return updated;
  } catch (error) {
    await prisma.$transaction(async (tx) => {
      await lockActiveWorkspace(tx, workspaceId);

      await tx.advertisingCampaign.updateMany({
        where: {
          id: campaignId,
          workspaceId,
          status: "PUBLISHING",
        },
        data: {
          status: "FAILED",
          lastError: error instanceof Error
            ? error.message
            : "Unknown publish error.",
        },
      });
    });

    throw error;
  }
}

export async function setCampaignActive(
  workspaceId: string,
  campaignId: string,
  userId: string,
  active: boolean
) {
  if (process.env.ENABLE_META_PUBLISHING !== "true") {
    throw new Error(
      "Live Meta campaign activation and pausing are currently disabled."
    );
  }

  const campaign = await prisma.advertisingCampaign.findFirst({
    where: { id: campaignId, workspaceId },
    include: { adAccount: { include: { metaIntegration: true } } },
  });

  if (!campaign) throw new CampaignAuthorizationError();

  if (campaign.adAccount.metaIntegration.workspaceId !== workspaceId) {
    throw new CampaignAuthorizationError();
  }

  if (!campaign.metaCampaignId || !campaign.publishedAt) {
    throw new Error("Campaign has not been successfully published to Meta.");
  }

  if (active && campaign.status !== "PAUSED") {
    throw new Error(
      `Only a PAUSED campaign can be activated. Current status: ${campaign.status}.`
    );
  }

  if (!active && campaign.status !== "ACTIVE") {
    throw new Error(
      `Only an ACTIVE campaign can be paused. Current status: ${campaign.status}.`
    );
  }

  // Claim the operation before calling Meta. Deletion checks PUBLISHING
  // campaigns and therefore cannot proceed while this request is running.
  const claim = await prisma.$transaction(async (tx) => {
    await lockActiveWorkspace(tx, workspaceId);

    return tx.advertisingCampaign.updateMany({
      where: {
        id: campaignId,
        workspaceId,
        status: campaign.status,
      },
      data: {
        status: "PUBLISHING",
        lastError: null,
      },
    });
  });

  if (claim.count !== 1) {
    throw new Error(
      "The campaign changed during this operation. Refresh and try again."
    );
  }

  const targetStatus = active ? "ACTIVE" : "PAUSED";

  try {
    const accessToken = await getDecryptedToken(workspaceId);

    await updateMetaCampaignStatus(
      accessToken,
      campaign.metaCampaignId,
      targetStatus
    );

    await prisma.$transaction(async (tx) => {
      await lockActiveWorkspace(tx, workspaceId);

      const updated = await tx.advertisingCampaign.updateMany({
        where: {
          id: campaignId,
          workspaceId,
          status: "PUBLISHING",
        },
        data: {
          status: targetStatus,
          lastError: null,
        },
      });

      if (updated.count !== 1) {
        throw new Error(
          "The campaign status could not be finalized. Manual reconciliation is required."
        );
      }

      await tx.auditLog.create({
        data: {
          workspaceId,
          userId,
          action: active ? "CAMPAIGN_RESUMED" : "CAMPAIGN_PAUSED",
          entityType: "AdvertisingCampaign",
          entityId: campaignId,
          metadata: {
            previousStatus: campaign.status,
            newStatus: targetStatus,
            metaCampaignId: campaign.metaCampaignId,
          },
        },
      });
    });
  } catch (error) {
    // Keep PUBLISHING if Meta's outcome is uncertain. This deliberately
    // blocks account deletion until the remote campaign is reconciled.
    try {
      await prisma.$transaction(async (tx) => {
        await lockActiveWorkspace(tx, workspaceId);

        await tx.advertisingCampaign.updateMany({
          where: {
            id: campaignId,
            workspaceId,
            status: "PUBLISHING",
          },
          data: {
            lastError: error instanceof Error
              ? error.message
              : "Meta campaign status could not be confirmed. Manual reconciliation is required.",
          },
        });
      });
    } catch (persistenceError) {
      console.error(
        "[campaigns] failed to persist activation reconciliation error",
        persistenceError
      );
    }

    throw error;
  }
}

/** Pulls real daily insights from Meta and stores them — never fabricated. */
export async function syncCampaignInsights(workspaceId: string, campaignId: string) {
  if (process.env.ENABLE_META_PUBLISHING !== "true") {
    throw new Error(
      "Meta performance syncing is currently disabled."
    );
  }

  const campaign = await prisma.advertisingCampaign.findFirst({
    where: { id: campaignId, workspaceId },
    include: { adAccount: { include: { metaIntegration: true } } },
  });

  if (!campaign) throw new CampaignAuthorizationError();
  if (!campaign.metaCampaignId) return;

  const expectedMetaCampaignId = campaign.metaCampaignId;
  const accessToken = await getDecryptedToken(workspaceId);
  const since = campaign.startDate ?? campaign.createdAt;
  const until = new Date();

  // Network calls happen outside the database transaction. If deletion
  // completes while Meta is responding, the lock/check below prevents writes.
  const insights = await getCampaignInsights(
    accessToken,
    expectedMetaCampaignId,
    since.toISOString().slice(0, 10),
    until.toISOString().slice(0, 10)
  );

  await prisma.$transaction(
    async (tx) => {
      await lockActiveWorkspace(tx, workspaceId);

      const currentCampaign = await tx.advertisingCampaign.findFirst({
        where: { id: campaignId, workspaceId },
        select: { id: true, metaCampaignId: true },
      });

      if (
        !currentCampaign ||
        currentCampaign.metaCampaignId !== expectedMetaCampaignId
      ) {
        throw new CampaignAuthorizationError();
      }

      for (const row of insights) {
        const conversions = row.actions?.find(
          (action) => action.action_type === "purchase"
        )?.value;

        const conversionValue = row.action_values?.find(
          (action) => action.action_type === "purchase"
        )?.value;

        const date = new Date(row.date_start);

        await tx.campaignInsight.upsert({
          where: {
            campaignId_date: { campaignId, date },
          },
          create: {
            campaignId,
            date,
            impressions: row.impressions ? BigInt(row.impressions) : null,
            reach: row.reach ? BigInt(row.reach) : null,
            clicks: row.clicks ? BigInt(row.clicks) : null,
            linkClicks: row.inline_link_clicks
              ? BigInt(row.inline_link_clicks)
              : null,
            spend: row.spend ? Number(row.spend) : null,
            ctr: row.ctr ? Number(row.ctr) : null,
            cpc: row.cpc ? Number(row.cpc) : null,
            cpm: row.cpm ? Number(row.cpm) : null,
            frequency: row.frequency ? Number(row.frequency) : null,
            conversions: conversions ? BigInt(conversions) : null,
            conversionValue: conversionValue
              ? Number(conversionValue)
              : null,
            raw: row as object,
          },
          update: {
            impressions: row.impressions ? BigInt(row.impressions) : null,
            reach: row.reach ? BigInt(row.reach) : null,
            clicks: row.clicks ? BigInt(row.clicks) : null,
            linkClicks: row.inline_link_clicks
              ? BigInt(row.inline_link_clicks)
              : null,
            spend: row.spend ? Number(row.spend) : null,
            ctr: row.ctr ? Number(row.ctr) : null,
            cpc: row.cpc ? Number(row.cpc) : null,
            cpm: row.cpm ? Number(row.cpm) : null,
            frequency: row.frequency ? Number(row.frequency) : null,
            conversions: conversions ? BigInt(conversions) : null,
            conversionValue: conversionValue
              ? Number(conversionValue)
              : null,
            raw: row as object,
            syncedAt: new Date(),
          },
        });
      }

      const syncTimestamp = await tx.advertisingCampaign.updateMany({
        where: { id: campaignId, workspaceId },
        data: { lastSyncedAt: new Date() },
      });

      if (syncTimestamp.count !== 1) {
        throw new CampaignAuthorizationError();
      }
    },
    {
      isolationLevel: "Serializable",
      timeout: 30000,
    }
  );
}
