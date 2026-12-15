"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireWorkspace } from "@/lib/session";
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

export async function createCampaignFromStrategyAction(formData: FormData) {
  const { workspace } = await requireWorkspace();
  const productId = String(formData.get("productId"));
  const adAccountId = String(formData.get("adAccountId"));
  const name = String(formData.get("name"));
  const strategy = JSON.parse(String(formData.get("strategy")));

  const campaign = await createDraftCampaign({
    workspaceId: workspace.id,
    productId,
    metaAdAccountId: adAccountId,
    name,
    strategy,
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
  const { workspace } = await requireWorkspace();
  await setCampaignActive(workspace.id, campaignId, active);
  revalidatePath(`/dashboard/campaigns/${campaignId}`);
}

export async function syncInsightsAction(campaignId: string) {
  const { workspace } = await requireWorkspace();
  await syncCampaignInsights(workspace.id, campaignId);
  revalidatePath(`/dashboard/campaigns/${campaignId}`);
}
