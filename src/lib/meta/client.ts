import { META_MARKETING_BASE_URL } from "./types";
import { parseGraphResponse } from "./graph-fetch";
import { createMetaAppSecretProof } from "./security";
import type { MetaAdAccountDTO, MetaInsightsDTO } from "./types";

/**
 * Server-side Meta Marketing API client.
 * Callers must verify workspace ownership before using these functions.
 * Never log request URLs or request bodies containing credentials.
 */

function authParams(accessToken: string): Record<string, string> {
  return {
    access_token: accessToken,
    appsecret_proof: createMetaAppSecretProof(accessToken),
  };
}

function graphUrl(
  path: string,
  params: Record<string, string> = {}
): URL {
  const url = new URL(`${META_MARKETING_BASE_URL}${path}`);

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  return url;
}

export async function listAdAccounts(
  accessToken: string
): Promise<MetaAdAccountDTO[]> {
  const url = graphUrl("/me/adaccounts", {
    fields:
      "id,name,currency,account_status,timezone_name,amount_spent,spend_cap",
    ...authParams(accessToken),
  });

  const response = await fetch(url.toString());
  const body = await parseGraphResponse<{ data: MetaAdAccountDTO[] }>(
    response
  );

  return body.data;
}

export async function getAdAccount(
  accessToken: string,
  adAccountId: string
): Promise<MetaAdAccountDTO> {
  const url = graphUrl(`/${adAccountId}`, {
    fields:
      "id,name,currency,account_status,timezone_name,amount_spent,spend_cap",
    ...authParams(accessToken),
  });

  const response = await fetch(url.toString());
  return parseGraphResponse<MetaAdAccountDTO>(response);
}

export interface CreateCampaignInput {
  adAccountId: string;
  name: string;
  objective: string;
  status: "PAUSED" | "ACTIVE";
  specialAdCategories?: string[];
}

export async function createMetaCampaign(
  accessToken: string,
  input: CreateCampaignInput
): Promise<{ id: string }> {
  const url = graphUrl(`/${input.adAccountId}/campaigns`);

  const response = await fetch(url.toString(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: input.name,
      objective: input.objective,
      status: input.status,
      special_ad_categories: input.specialAdCategories ?? [],
      ...authParams(accessToken),
    }),
  });

  return parseGraphResponse<{ id: string }>(response);
}

export interface CreateAdSetInput {
  adAccountId: string;
  campaignId: string;
  name: string;
  dailyBudgetMinorUnits: number;
  billingEvent: string;
  optimizationGoal: string;
  targeting: Record<string, unknown>;
  status: "PAUSED" | "ACTIVE";
}

export async function createMetaAdSet(
  accessToken: string,
  input: CreateAdSetInput
): Promise<{ id: string }> {
  const url = graphUrl(`/${input.adAccountId}/adsets`);

  const response = await fetch(url.toString(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: input.name,
      campaign_id: input.campaignId,
      daily_budget: input.dailyBudgetMinorUnits,
      billing_event: input.billingEvent,
      optimization_goal: input.optimizationGoal,
      targeting: input.targeting,
      status: input.status,
      ...authParams(accessToken),
    }),
  });

  return parseGraphResponse<{ id: string }>(response);
}

export async function updateMetaCampaignStatus(
  accessToken: string,
  campaignId: string,
  status: "ACTIVE" | "PAUSED"
): Promise<{ success: boolean }> {
  const url = graphUrl(`/${campaignId}`);

  const response = await fetch(url.toString(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      status,
      ...authParams(accessToken),
    }),
  });

  return parseGraphResponse<{ success: boolean }>(response);
}

export async function getCampaignInsights(
  accessToken: string,
  campaignId: string,
  since: string,
  until: string
): Promise<MetaInsightsDTO[]> {
  const url = graphUrl(`/${campaignId}/insights`, {
    fields:
      "impressions,reach,clicks,inline_link_clicks,spend,ctr,cpc,cpm,frequency,actions,action_values",
    time_range: JSON.stringify({ since, until }),
    time_increment: "1",
    ...authParams(accessToken),
  });

  const response = await fetch(url.toString());
  const body = await parseGraphResponse<{ data: MetaInsightsDTO[] }>(
    response
  );

  return body.data;
}


export interface MetaPageDTO { id: string; name: string; category?: string; access_token: string }

export async function listManagedPages(accessToken: string): Promise<MetaPageDTO[]> {
  const url = graphUrl("/me/accounts", { fields: "id,name,category,access_token", limit: "100", ...authParams(accessToken) });
  const body = await parseGraphResponse<{ data: MetaPageDTO[] }>(await fetch(url.toString()));
  return body.data ?? [];
}

export async function createMetaAdCreative(accessToken: string, input: { adAccountId: string; name: string; pageId: string; imageUrl: string; link: string; message: string; headline: string; description?: string; callToAction: string }): Promise<{ id: string }> {
  const url = graphUrl(`/${input.adAccountId}/adcreatives`);
  const response = await fetch(url.toString(), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
    name: input.name,
    object_story_spec: { page_id: input.pageId, link_data: { link: input.link, image_url: input.imageUrl, message: input.message, name: input.headline, description: input.description ?? "", call_to_action: { type: input.callToAction, value: { link: input.link } } } },
    ...authParams(accessToken),
  }) });
  return parseGraphResponse<{ id: string }>(response);
}

export async function createMetaAd(accessToken: string, input: { adAccountId: string; adSetId: string; creativeId: string; name: string }): Promise<{ id: string }> {
  const url = graphUrl(`/${input.adAccountId}/ads`);
  const response = await fetch(url.toString(), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
    name: input.name, adset_id: input.adSetId, creative: { creative_id: input.creativeId }, status: "PAUSED", ...authParams(accessToken),
  }) });
  return parseGraphResponse<{ id: string }>(response);
}
