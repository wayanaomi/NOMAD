import { prisma } from "@/lib/db";
import { encryptSecret, decryptSecret } from "@/lib/crypto";
import {
  exchangeCodeForToken,
  exchangeForLongLivedToken,
  fetchMetaUserId,
} from "@/lib/meta/oauth";
import { listAdAccounts } from "@/lib/meta/client";

export class WorkspaceAuthorizationError extends Error {
  constructor() {
    super("You do not have access to this workspace's Meta integration.");
    this.name = "WorkspaceAuthorizationError";
  }
}

/** Completes the OAuth code exchange and stores the encrypted, long-lived token. */
export async function connectMetaAccount(workspaceId: string, code: string) {
  const shortLived = await exchangeCodeForToken(code);
  const longLived = await exchangeForLongLivedToken(shortLived.access_token);
  const metaUserId = await fetchMetaUserId(longLived.access_token);

  const expiresAt = longLived.expires_in
    ? new Date(Date.now() + longLived.expires_in * 1000)
    : null;

  const integration = await prisma.metaIntegration.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      metaUserId,
      accessTokenCiphertext: encryptSecret(longLived.access_token),
      tokenType: longLived.token_type,
      scopes: ["ads_management", "ads_read", "business_management"],
      expiresAt,
      status: "CONNECTED",
    },
    update: {
      metaUserId,
      accessTokenCiphertext: encryptSecret(longLived.access_token),
      tokenType: longLived.token_type,
      expiresAt,
      status: "CONNECTED",
      lastError: null,
    },
  });

  await syncAdAccounts(workspaceId);

  await prisma.auditLog.create({
    data: {
      workspaceId,
      action: "META_CONNECTED",
      entityType: "MetaIntegration",
      entityId: integration.id,
    },
  });

  return integration;
}

async function getDecryptedToken(workspaceId: string): Promise<string> {
  const integration = await prisma.metaIntegration.findUnique({ where: { workspaceId } });
  if (!integration) throw new Error("No Meta integration found for this workspace.");
  return decryptSecret(integration.accessTokenCiphertext);
}

export async function syncAdAccounts(workspaceId: string) {
  const integration = await prisma.metaIntegration.findUnique({ where: { workspaceId } });
  if (!integration) throw new Error("No Meta integration found for this workspace.");

  const accessToken = decryptSecret(integration.accessTokenCiphertext);

  try {
    const accounts = await listAdAccounts(accessToken);
    for (const account of accounts) {
      await prisma.metaAdAccount.upsert({
        where: {
          metaIntegrationId_metaAdAccountId: {
            metaIntegrationId: integration.id,
            metaAdAccountId: account.id,
          },
        },
        create: {
          metaIntegrationId: integration.id,
          metaAdAccountId: account.id,
          name: account.name,
          currency: account.currency,
          accountStatus: String(account.account_status),
          timezoneName: account.timezone_name,
        },
        update: {
          name: account.name,
          currency: account.currency,
          accountStatus: String(account.account_status),
          timezoneName: account.timezone_name,
        },
      });
    }
    await prisma.metaIntegration.update({
      where: { id: integration.id },
      data: { lastSyncedAt: new Date(), lastError: null, status: "CONNECTED" },
    });
  } catch (error) {
    await prisma.metaIntegration.update({
      where: { id: integration.id },
      data: {
        lastError: error instanceof Error ? error.message : "Unknown error syncing ad accounts.",
      },
    });
    throw error;
  }
}

export async function selectAdAccount(workspaceId: string, adAccountId: string) {
  const integration = await prisma.metaIntegration.findUnique({
    where: { workspaceId },
    include: { adAccounts: true },
  });
  if (!integration) throw new Error("No Meta integration found for this workspace.");

  const target = integration.adAccounts.find((a) => a.id === adAccountId);
  if (!target) throw new WorkspaceAuthorizationError();

  await prisma.$transaction([
    prisma.metaAdAccount.updateMany({
      where: { metaIntegrationId: integration.id },
      data: { isSelected: false },
    }),
    prisma.metaAdAccount.update({ where: { id: adAccountId }, data: { isSelected: true } }),
  ]);
}

export async function disconnectMetaAccount(workspaceId: string) {
  const integration = await prisma.metaIntegration.findUnique({ where: { workspaceId } });
  if (!integration) return;

  await prisma.metaIntegration.update({
    where: { workspaceId },
    data: { status: "REVOKED", accessTokenCiphertext: "" },
  });

  await prisma.auditLog.create({
    data: {
      workspaceId,
      action: "META_DISCONNECTED",
      entityType: "MetaIntegration",
      entityId: integration.id,
    },
  });
}

export { getDecryptedToken };
