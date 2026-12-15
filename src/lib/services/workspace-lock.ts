import { Prisma } from "@prisma/client";

export class WorkspaceUnavailableError extends Error {
  constructor() {
    super("This workspace is unavailable or account deletion is in progress.");
    this.name = "WorkspaceUnavailableError";
  }
}

/**
 * Locks the workspace row until the surrounding transaction commits.
 * Every operation that can create or change workspace-owned resources
 * must use this lock before proceeding.
 */
export async function lockActiveWorkspace(
  tx: Prisma.TransactionClient,
  workspaceId: string
): Promise<void> {
  const rows = await tx.$queryRaw<
    Array<{ id: string; deletionRequestedAt: Date | null }>
  >`
    SELECT "id", "deletionRequestedAt"
    FROM "Workspace"
    WHERE "id" = ${workspaceId}
    FOR UPDATE
  `;

  const workspace = rows[0];

  if (!workspace || workspace.deletionRequestedAt !== null) {
    throw new WorkspaceUnavailableError();
  }
}
