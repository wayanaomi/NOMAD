import { META_GRAPH_BASE_URL } from "./types";
import { parseGraphResponse } from "./graph-fetch";
import type { MetaAdAccountDTO, MetaInsightsDTO } from "./types";

/**
 * Thin, typed wrapper around the Meta Graph/Marketing API. Every call takes
 * an explicit access token — callers are responsible for decrypting the
 * stored token first (see lib/services/meta-service.ts) and for verifying
 * the requesting user actually owns the workspace/integration in question.
 */

function graphUrl(path: string, params: Record<string, string> = {}): URL {
  const url = new URL(`${META_GRAPH_BASE_URL}${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return url;
}

export async function listAdAccounts(accessToken: string): Promise<MetaAdAccountDTO[]> {
  const url = graphUrl("/me/adaccounts", {
    fields: "id,name,currency,account_status,timezone_name,amount_spent,spend_cap",
    access_token: accessToken,
  });
  const response = await fetch(url.toString());
  const body = await parseGraphResponse<{ data: MetaAdAccountDTO[] }>(response);
  return body.data;
}

export async function getAdAccount(
  accessToken: string,
  adAccountId: string
): Promise<MetaAdAccountDTO> {
  const url = graphUrl(`/${adAccountId}`, {
    fields: "id,name,currency,account_status,timezone_name,amount_spent,spend_cap",
    access_token: accessToken,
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
      access_token: accessToken,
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
      access_token: accessToken,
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
    body: JSON.stringify({ status, access_token: accessToken }),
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
    access_token: accessToken,
  });
  const response = await fetch(url.toString());
  const body = await parseGraphResponse<{ data: MetaInsightsDTO[] }>(response);
  return body.data;
}
