import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { lockActiveWorkspace } from "@/lib/services/workspace-lock";

export class AccountDeletionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AccountDeletionError";
  }
}

export async function deleteUserAccount(params: {
  userId: string;
  currentPassword: string;
  confirmation: string;
  acknowledgeMetaCampaigns: boolean;
}) {
  if (params.confirmation !== "DELETE MY ACCOUNT") {
    throw new AccountDeletionError("Enter DELETE MY ACCOUNT exactly to confirm.");
  }

  if (!params.acknowledgeMetaCampaigns) {
    throw new AccountDeletionError(
      "Please acknowledge that campaigns already created in Meta may need to be managed separately."
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: {
      id: true,
      passwordHash: true,
      workspace: {
        select: { id: true },
      },
    },
  });

  if (!user?.workspace) {
    throw new AccountDeletionError("Your account or workspace could not be found.");
  }

  const passwordValid = await bcrypt.compare(
    params.currentPassword,
    user.passwordHash
  );

  if (!passwordValid) {
    throw new AccountDeletionError("Your current password is incorrect.");
  }

  const workspaceId = user.workspace.id;

  // Keep deletion atomic. Operations that use the shared workspace lock
  // either finish before this transaction or see that the workspace is gone.
  await prisma.$transaction(
    async (tx) => {
      await lockActiveWorkspace(tx, workspaceId);

      const activeCampaigns = await tx.advertisingCampaign.count({
        where: {
          workspaceId,
          status: { in: ["ACTIVE", "PUBLISHING"] },
        },
      });

      if (activeCampaigns > 0) {
        throw new AccountDeletionError(
          "Account deletion is blocked because you have active or publishing campaigns. Resolve those campaigns before trying again."
        );
      }

      // Preserve the financial transaction record while removing links
      // and customer-identifying information.
      await tx.purchase.updateMany({
        where: { workspaceId },
        data: {
          workspaceId: null,
          productId: null,
          campaignId: null,
          customerEmail: null,
          customerPhone: null,
        },
      });

      // Retain audit records without identifying the deleted user/workspace.
      await tx.auditLog.updateMany({
        where: {
          OR: [
            { workspaceId },
            { userId: params.userId },
          ],
        },
        data: {
          workspaceId: null,
          userId: null,
          entityId: null,
          metadata: Prisma.DbNull,
        },
      });

      // Workspace-owned records are removed through their declared
      // database cascade relations. Purchase records are retained.
      await tx.workspace.delete({
        where: {
          id: workspaceId,
          ownerId: params.userId,
        },
      });

      // User-owned authentication tokens are removed through their
      // declared cascade relations.
      await tx.user.delete({
        where: { id: params.userId },
      });
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      timeout: 30000,
    }
  );
}
