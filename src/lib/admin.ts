import "server-only";

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

export async function requireSuperAdmin() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/sign-in");
  }

  // Always read the current role from the database.
  // Never rely on a potentially stale JWT role.
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  });

  if (!user || user.role !== "SUPER_ADMIN") {
    redirect("/dashboard");
  }

  return user;
}
