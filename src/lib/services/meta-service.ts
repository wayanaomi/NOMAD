import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { lockActiveWorkspace } from "@/lib/services/workspace-lock";
import { encryptSecret, decryptSecret } from "@/lib/crypto";
import {
  exchangeCodeForToken,
  exchangeForLongLivedToken,
  fetchMetaUserId,
} from "@/lib/meta/oauth";
import { listAdAccounts, listManagedPages } from "@/lib/meta/client";

export class WorkspaceAuthorizationError extends Error {
  constructor() {
    super("You do not have access to this workspace's Meta integration.");
    this.name = "WorkspaceAuthorizationError";
  }
}

export class MetaAccountConflictError extends Error {
  constructor() {
    super(
      "This workspace is already connected to a different Meta account. Disconnect the existing account before connecting another."
    );
    this.name = "MetaAccountConflictError";
  }
}

/**
 * Exchanges OAuth credentials and atomically persists the integration,
 * discovered ad accounts and audit record.
 */
export async function connectMetaAccount(
  workspaceId: string,
  userId: string,
  code: string
) {
  // Exchange credentials outside the database transaction.
  const shortLived = await exchangeCodeForToken(code);
  const longLived = await exchangeForLongLivedToken(
    shortLived.access_token
  );

  const metaUserId = await fetchMetaUserId(longLived.access_token);
  const accounts = await listAdAccounts(longLived.access_token);
  const pages = await listManagedPages(longLived.access_token);

  const expiresAt =
    typeof longLived.expires_in === "number" &&
    Number.isFinite(longLived.expires_in) &&
    longLived.expires_in > 0
      ? new Date(Date.now() + longLived.expires_in * 1000)
      : null;

  const encryptedToken = encryptSecret(longLived.access_token);
  const syncedAt = new Date();

  // Only persist credentials after acquiring the workspace lock.
  return prisma.$transaction(
    async (tx) => {
      await lockActiveWorkspace(tx, workspaceId);

      const existing = await tx.metaIntegration.findUnique({
        where: { workspaceId },
        select: { id: true, metaUserId: true },
      });

      if (existing && existing.metaUserId !== metaUserId) {
        throw new MetaAccountConflictError();
      }

      const integration = await tx.metaIntegration.upsert({
        where: { workspaceId },
        create: {
          workspaceId,
          metaUserId,
          accessTokenCiphertext: encryptedToken,
          tokenType: longLived.token_type,
          scopes: ["ads_management", "ads_read", "business_management", "pages_show_list", "pages_read_engagement", "pages_manage_ads"],
          expiresAt,
          status: "CONNECTED",
          lastSyncedAt: syncedAt,
          lastError: null,
        },
        update: {
          metaUserId,
          accessTokenCiphertext: encryptedToken,
          tokenType: longLived.token_type,
          expiresAt,
          status: "CONNECTED",
          lastSyncedAt: syncedAt,
          lastError: null,
        },
      });

      for (const page of pages) {
        await tx.metaPage.upsert({
          where: { metaIntegrationId_metaPageId: { metaIntegrationId: integration.id, metaPageId: page.id } },
          create: { metaIntegrationId: integration.id, metaPageId: page.id, name: page.name, category: page.category, accessTokenCiphertext: encryptSecret(page.access_token) },
          update: { name: page.name, category: page.category, accessTokenCiphertext: encryptSecret(page.access_token) },
        });
      }

      for (const account of accounts) {
        await tx.metaAdAccount.upsert({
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

      await tx.auditLog.create({
        data: {
          workspaceId,
          userId,
          action: "META_CONNECTED",
          entityType: "MetaIntegration",
          entityId: integration.id,
          metadata: {
            metaUserId,
            discoveredAdAccountCount: accounts.length,
            discoveredPageCount: pages.length,
          },
        },
      });

      return integration;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  );
}

export class MetaIntegrationUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MetaIntegrationUnavailableError";
  }
}

async function getDecryptedToken(workspaceId: string): Promise<string> {
  const integration = await prisma.metaIntegration.findUnique({
    where: { workspaceId },
  });

  if (!integration) {
    throw new MetaIntegrationUnavailableError(
      "No Meta integration found for this workspace."
    );
  }

  if (integration.status !== "CONNECTED") {
    throw new MetaIntegrationUnavailableError(
      `Meta integration is not connected. Current status: ${integration.status}.`
    );
  }

  if (!integration.accessTokenCiphertext) {
    throw new MetaIntegrationUnavailableError(
      "Meta access token is unavailable. Please reconnect your Meta account."
    );
  }

  if (integration.expiresAt && integration.expiresAt.getTime() <= Date.now()) {
    await prisma.$transaction(async (tx) => {
      await lockActiveWorkspace(tx, workspaceId);

      await tx.metaIntegration.updateMany({
        where: {
          id: integration.id,
          workspaceId,
          status: "CONNECTED",
          expiresAt: { lte: new Date() },
        },
        data: {
          status: "EXPIRED",
          lastError: "Meta access token has expired. Reconnect your Meta account.",
        },
      });
    });

    throw new MetaIntegrationUnavailableError(
      "Meta access token has expired. Please reconnect your Meta account."
    );
  }

  return decryptSecret(integration.accessTokenCiphertext);
}

export async function syncAdAccounts(workspaceId: string) {
  const integration = await prisma.metaIntegration.findUnique({
    where: { workspaceId },
  });

  if (!integration) {
    throw new Error("No Meta integration found for this workspace.");
  }

  const accessToken = await getDecryptedToken(workspaceId);
  const accounts = await listAdAccounts(accessToken);

  // Recheck and persist under the workspace lock.
  await prisma.$transaction(
    async (tx) => {
      await lockActiveWorkspace(tx, workspaceId);

      const currentIntegration = await tx.metaIntegration.findUnique({
        where: { workspaceId },
        select: { id: true },
      });

      if (!currentIntegration || currentIntegration.id !== integration.id) {
        throw new Error("The Meta integration changed during account syncing.");
      }

      for (const account of accounts) {
        await tx.metaAdAccount.upsert({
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

      await tx.metaIntegration.update({
        where: { id: integration.id },
        data: {
          lastSyncedAt: new Date(),
          lastError: null,
          status: "CONNECTED",
        },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  );
}

export async function selectAdAccount(
  workspaceId: string,
  adAccountId: string
) {
  await prisma.$transaction(async (tx) => {
    await lockActiveWorkspace(tx, workspaceId);

    const integration = await tx.metaIntegration.findUnique({
      where: { workspaceId },
      select: { id: true },
    });

    if (!integration) {
      throw new Error("No Meta integration found for this workspace.");
    }

    const target = await tx.metaAdAccount.findFirst({
      where: {
        id: adAccountId,
        metaIntegrationId: integration.id,
      },
      select: { id: true },
    });

    if (!target) throw new WorkspaceAuthorizationError();

    await tx.metaAdAccount.updateMany({
      where: { metaIntegrationId: integration.id },
      data: { isSelected: false },
    });

    await tx.metaAdAccount.update({
      where: { id: target.id },
      data: { isSelected: true },
    });
  });
}


export async function selectMetaPage(workspaceId: string, pageId: string) {
  await prisma.$transaction(async (tx) => {
    await lockActiveWorkspace(tx, workspaceId);
    const integration = await tx.metaIntegration.findUnique({ where: { workspaceId }, select: { id: true } });
    if (!integration) throw new Error("No Meta integration found for this workspace.");
    const page = await tx.metaPage.findFirst({ where: { id: pageId, metaIntegrationId: integration.id }, select: { id: true } });
    if (!page) throw new WorkspaceAuthorizationError();
    await tx.metaPage.updateMany({ where: { metaIntegrationId: integration.id }, data: { isSelected: false } });
    await tx.metaPage.update({ where: { id: page.id }, data: { isSelected: true } });
  });
}

export async function getSelectedMetaPageToken(workspaceId: string): Promise<{ pageId: string; token: string }> {
  const page = await prisma.metaPage.findFirst({ where: { metaIntegration: { workspaceId }, isSelected: true } });
  if (!page) throw new Error("Select a Facebook Page in Meta connection settings before publishing.");
  return { pageId: page.metaPageId, token: decryptSecret(page.accessTokenCiphertext) };
}

export async function disconnectMetaAccount(workspaceId: string) {
  await prisma.$transaction(async (tx) => {
    await lockActiveWorkspace(tx, workspaceId);

    const integration = await tx.metaIntegration.findUnique({
      where: { workspaceId },
    });

    if (!integration) return;

    await tx.metaIntegration.update({
      where: { workspaceId },
      data: { status: "REVOKED", accessTokenCiphertext: "" },
    });

    await tx.auditLog.create({
      data: {
        workspaceId,
        action: "META_DISCONNECTED",
        entityType: "MetaIntegration",
        entityId: integration.id,
      },
    });
  });
}

export { getDecryptedToken };
