function getApiVersion(name: string, fallback: string): string {
  const version = process.env[name] ?? fallback;

  if (!/^v\d+\.\d+$/.test(version)) {
    throw new Error(`${name} must use the format vXX.0.`);
  }

  return version;
}

export const META_GRAPH_API_VERSION = getApiVersion(
  "META_GRAPH_API_VERSION",
  "v27.0"
);

export const META_MARKETING_API_VERSION = getApiVersion(
  "META_MARKETING_API_VERSION",
  "v27.0"
);

export const WHATSAPP_GRAPH_API_VERSION = getApiVersion(
  "WHATSAPP_GRAPH_API_VERSION",
  "v27.0"
);

export const META_GRAPH_BASE_URL =
  `https://graph.facebook.com/${META_GRAPH_API_VERSION}`;

export const META_MARKETING_BASE_URL =
  `https://graph.facebook.com/${META_MARKETING_API_VERSION}`;

/** Scopes requested during Facebook Login for Business — kept to the minimum needed. */
export const META_OAUTH_SCOPES = ["ads_management", "ads_read", "business_management", "pages_show_list", "pages_read_engagement", "pages_manage_ads"] as const;

export class MetaApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly code?: number,
    public readonly fbtraceId?: string
  ) {
    super(message);
    this.name = "MetaApiError";
  }
}

export class MetaNotConfiguredError extends Error {
  constructor(missing: string) {
    super(
      `Meta integration is not configured: ${missing} is missing. ` +
        "Set the required META_* environment variables before connecting a Meta account."
    );
    this.name = "MetaNotConfiguredError";
  }
}

export interface MetaOAuthTokenResponse {
  access_token: string;
  token_type: string;
  expires_in?: number;
}

export interface MetaAdAccountDTO {
  id: string; // "act_123..."
  name: string;
  currency: string;
  account_status: number;
  timezone_name?: string;
  amount_spent?: string;
  spend_cap?: string;
}

export interface MetaInsightsDTO {
  date_start: string;
  date_stop: string;
  impressions?: string;
  reach?: string;
  clicks?: string;
  inline_link_clicks?: string;
  spend?: string;
  ctr?: string;
  cpc?: string;
  cpm?: string;
  frequency?: string;
  actions?: Array<{ action_type: string; value: string }>;
  action_values?: Array<{ action_type: string; value: string }>;
}
