import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

export async function requireWorkspace() {
  const session = await auth();

  if (!session?.user?.id || !session.user.workspaceId) {
    redirect("/sign-in");
  }

  const workspace = await prisma.workspace.findFirst({
    where: {
      id: session.user.workspaceId,
      ownerId: session.user.id,
      deletionRequestedAt: null,
    },
  });

  if (!workspace) {
    redirect("/sign-in");
  }

  return {
    userId: session.user.id,
    workspace,
  };
}
