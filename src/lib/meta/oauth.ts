import {
  META_GRAPH_API_VERSION,
  META_GRAPH_BASE_URL,
  META_OAUTH_SCOPES,
  MetaNotConfiguredError,
  type MetaOAuthTokenResponse,
} from "./types";
import { parseGraphResponse } from "./graph-fetch";
import { createMetaAppSecretProof } from "./security";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new MetaNotConfiguredError(name);
  return value;
}

/**
 * Builds the Facebook Login for Business authorization URL.
 * `state` must be a cryptographically random, per-request value stored
 * server-side (e.g. in a short-lived signed cookie) and verified on callback
 * to prevent CSRF.
 */
export function buildMetaAuthorizationUrl(state: string): string {
  const appId = requireEnv("META_APP_ID");
  const redirectUri = requireEnv("META_OAUTH_REDIRECT_URI");

  const url = new URL(`https://www.facebook.com/${META_GRAPH_API_VERSION}/dialog/oauth`);
  url.searchParams.set("client_id", appId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("scope", META_OAUTH_SCOPES.join(","));
  url.searchParams.set("response_type", "code");
  return url.toString();
}

export async function exchangeCodeForToken(code: string): Promise<MetaOAuthTokenResponse> {
  const appId = requireEnv("META_APP_ID");
  const appSecret = requireEnv("META_APP_SECRET");
  const redirectUri = requireEnv("META_OAUTH_REDIRECT_URI");

  const url = new URL(`${META_GRAPH_BASE_URL}/oauth/access_token`);
  url.searchParams.set("client_id", appId);
  url.searchParams.set("client_secret", appSecret);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("code", code);

  const response = await fetch(url.toString());
  return parseGraphResponse<MetaOAuthTokenResponse>(response);
}

/** Exchanges a short-lived user token for a long-lived one (~60 days). */
export async function exchangeForLongLivedToken(
  shortLivedToken: string
): Promise<MetaOAuthTokenResponse> {
  const appId = requireEnv("META_APP_ID");
  const appSecret = requireEnv("META_APP_SECRET");

  const url = new URL(`${META_GRAPH_BASE_URL}/oauth/access_token`);
  url.searchParams.set("grant_type", "fb_exchange_token");
  url.searchParams.set("client_id", appId);
  url.searchParams.set("client_secret", appSecret);
  url.searchParams.set("fb_exchange_token", shortLivedToken);

  const response = await fetch(url.toString());
  return parseGraphResponse<MetaOAuthTokenResponse>(response);
}

export async function fetchMetaUserId(accessToken: string): Promise<string> {
  const url = new URL(`${META_GRAPH_BASE_URL}/me`);
  url.searchParams.set("fields", "id");
  url.searchParams.set("access_token", accessToken);
  url.searchParams.set(
    "appsecret_proof",
    createMetaAppSecretProof(accessToken)
  );

  const response = await fetch(url.toString());
  const body = await parseGraphResponse<{ id: string }>(response);
  return body.id;
}
