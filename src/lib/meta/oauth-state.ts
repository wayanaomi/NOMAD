import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const META_OAUTH_STATE_COOKIE = "meta_oauth_state";

interface OAuthStatePayload {
  state: string;
  userId: string;
  workspaceId: string;
  expiresAt: number;
}

function getSigningSecret(): string {
  const secret = process.env.AUTH_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must be configured before Meta OAuth can start.");
  }

  return secret;
}

function sign(value: string): string {
  return createHmac("sha256", getSigningSecret())
    .update(value)
    .digest("base64url");
}

export function createMetaOAuthState(userId: string, workspaceId: string) {
  const payload: OAuthStatePayload = {
    state: randomBytes(32).toString("hex"),
    userId,
    workspaceId,
    expiresAt: Date.now() + 10 * 60 * 1000,
  };

  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");

  return {
    state: payload.state,
    cookieValue: `${encoded}.${sign(encoded)}`,
  };
}

export function verifyMetaOAuthState(
  cookieValue: string,
  returnedState: string,
  userId: string,
  workspaceId: string
): boolean {
  try {
    const separator = cookieValue.lastIndexOf(".");
    if (separator <= 0) return false;

    const encoded = cookieValue.slice(0, separator);
    const suppliedSignature = cookieValue.slice(separator + 1);
    const expectedSignature = sign(encoded);

    const supplied = Buffer.from(suppliedSignature, "base64url");
    const expected = Buffer.from(expectedSignature, "base64url");

    if (
      supplied.length !== expected.length ||
      !timingSafeEqual(supplied, expected)
    ) {
      return false;
    }

    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as OAuthStatePayload;

    return (
      payload.state === returnedState &&
      payload.userId === userId &&
      payload.workspaceId === workspaceId &&
      Number.isFinite(payload.expiresAt) &&
      payload.expiresAt > Date.now()
    );
  } catch {
    return false;
  }
}
