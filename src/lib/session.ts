import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

export async function requireWorkspace() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const workspace = session.user.workspaceId
    ? await prisma.workspace.findUnique({ where: { id: session.user.workspaceId } })
    : null;

  if (!workspace) redirect("/sign-in");

  return { userId: session.user.id, workspace };
}
