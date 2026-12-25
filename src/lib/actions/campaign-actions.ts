"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireWorkspace } from "@/lib/session";
import { z } from "zod";
import { campaignStrategySchema } from "@/lib/ai/schemas";
import { prisma } from "@/lib/db";
import {
  generateCampaignStrategy,
  type BusinessBrief,
} from "@/lib/services/advertising-intelligence-service";
import {
  createDraftCampaign,
  approveCampaign,
  publishCampaign,
  setCampaignActive,
  syncCampaignInsights,
} from "@/lib/services/campaign-service";
import type { ActionState } from "@/lib/actions/auth-actions";

export interface StrategyActionState extends ActionState {
  strategy?: Awaited<ReturnType<typeof generateCampaignStrategy>>;
  productId?: string;
}

export async function generateStrategyAction(
  _prevState: StrategyActionState,
  formData: FormData
): Promise<StrategyActionState> {
  const { workspace } = await requireWorkspace();
  const productId = String(formData.get("productId"));

  const product = await prisma.product.findFirst({ where: { id: productId, workspaceId: workspace.id } });
  if (!product) return { error: "Product not found." };

  const brief: BusinessBrief = {
    businessName: workspace.name,
    productName: product.name,
    productType: product.type,
    category: product.category,
    description: product.description,
    price: product.price ? Number(product.price) : undefined,
    currency: product.currency ?? undefined,
    targetLocation: String(formData.get("targetLocation") ?? "Nigeria"),
    businessObjective: String(formData.get("objective") ?? ""),
    audienceDescription: String(formData.get("audienceDescription") ?? "") || undefined,
  };

  try {
    const strategy = await generateCampaignStrategy(workspace.id, brief);
    return { success: true, strategy, productId };
  } catch (error) {
    console.error("[campaigns] strategy generation failed", error);
    return {
      error:
        error instanceof Error
          ? error.message
          : "Something went wrong generating the strategy. Please try again.",
      productId,
    };
  }
}

const campaignFormSchema = z.object({
  productId: z.string().trim().min(1).max(128),
  adAccountId: z.string().trim().min(1).max(128),
  name: z.string().trim().min(2).max(120),
});

export async function createCampaignFromStrategyAction(formData: FormData) {
  const { workspace } = await requireWorkspace();

  const readTextField = (field: string): string => {
    const value = formData.get(field);
    if (typeof value !== "string") {
      throw new Error(`Invalid or missing campaign field: ${field}.`);
    }
    return value;
  };

  const formResult = campaignFormSchema.safeParse({
    productId: readTextField("productId"),
    adAccountId: readTextField("adAccountId"),
    name: readTextField("name"),
  });

  if (!formResult.success) {
    throw new Error("Campaign details are invalid. Please review the form and try again.");
  }

  const rawStrategy = readTextField("strategy");

  if (rawStrategy.length === 0 || rawStrategy.length > 50_000) {
    throw new Error("Campaign strategy is missing or exceeds the allowed size.");
  }

  let parsedStrategy: unknown;

  try {
    parsedStrategy = JSON.parse(rawStrategy);
  } catch {
    throw new Error("Campaign strategy is not valid JSON. Please generate the strategy again.");
  }

  const strategyResult = campaignStrategySchema.safeParse(parsedStrategy);

  if (!strategyResult.success) {
    console.error(
      "[campaigns] submitted strategy failed validation",
      strategyResult.error.flatten()
    );
    throw new Error("Campaign strategy is invalid or has been modified. Please generate it again.");
  }

  const campaign = await createDraftCampaign({
    workspaceId: workspace.id,
    productId: formResult.data.productId,
    metaAdAccountId: formResult.data.adAccountId,
    name: formResult.data.name,
    strategy: strategyResult.data,
  });

  redirect(`/dashboard/campaigns/${campaign.id}`);
}

export async function approveCampaignAction(campaignId: string) {
  const { workspace, userId } = await requireWorkspace();
  await approveCampaign(workspace.id, campaignId, userId);
  revalidatePath(`/dashboard/campaigns/${campaignId}`);
}

export async function publishCampaignAction(campaignId: string) {
  const { workspace } = await requireWorkspace();
  await publishCampaign(workspace.id, campaignId);
  revalidatePath(`/dashboard/campaigns/${campaignId}`);
}

export async function setCampaignActiveAction(campaignId: string, active: boolean) {
  const { workspace, userId } = await requireWorkspace();
  await setCampaignActive(workspace.id, campaignId, userId, active);
  revalidatePath(`/dashboard/campaigns/${campaignId}`);
}

export async function syncInsightsAction(campaignId: string) {
  const { workspace } = await requireWorkspace();
  await syncCampaignInsights(workspace.id, campaignId);
  revalidatePath(`/dashboard/campaigns/${campaignId}`);
}


export async function updateCreativeImageAction(creativeId: string, formData: FormData) {
  const { workspace } = await requireWorkspace();
  const imageUrl = String(formData.get("imageUrl") ?? "").trim();
  if (imageUrl && (!/^https:\/\//i.test(imageUrl) || imageUrl.length > 2048)) {
    throw new Error("Enter a valid public HTTPS image URL (maximum 2048 characters).");
  }

  const creative = await prisma.campaignCreative.findFirst({
    where: { id: creativeId, adSet: { campaign: { workspaceId: workspace.id } } },
    select: { id: true, adSet: { select: { campaignId: true, campaign: { select: { status: true } } } } },
  });
  if (!creative) throw new Error("Creative not found.");
  if (!["DRAFT", "APPROVED", "FAILED"].includes(creative.adSet.campaign.status)) {
    throw new Error("Creative images cannot be changed after publishing has started.");
  }

  await prisma.campaignCreative.update({ where: { id: creative.id }, data: { mediaUrl: imageUrl || null } });
  revalidatePath(`/dashboard/campaigns/${creative.adSet.campaignId}`);
}
