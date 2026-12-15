import { createHmac } from "node:crypto";

/**
 * Generates Meta's appsecret_proof for server-side Graph API requests.
 * Never expose the app secret or generated proof to browser code.
 */
export function createMetaAppSecretProof(accessToken: string): string {
  const appSecret = process.env.META_APP_SECRET;

  if (!appSecret || !appSecret.trim()) {
    throw new Error(
      "META_APP_SECRET is not configured. Meta API requests are unavailable."
    );
  }

  if (!accessToken || !accessToken.trim()) {
    throw new Error("A Meta access token is required.");
  }

  return createHmac("sha256", appSecret)
    .update(accessToken)
    .digest("hex");
}
