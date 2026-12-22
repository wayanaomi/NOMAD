"use server";

import { UserRole } from "@prisma/client";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/admin";

export async function updateUserRole(formData: FormData) {
  const admin = await requireSuperAdmin();

  const userId = String(formData.get("userId") ?? "").trim();
  const nextRole = String(formData.get("role") ?? "");

  if (!userId || !["USER", "SUPER_ADMIN"].includes(nextRole)) {
    throw new Error("Invalid user or role.");
  }

  if (userId === admin.id) {
    throw new Error("You cannot change your own administrator role.");
  }

  await prisma.$transaction(async (tx) => {
    const target = await tx.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, email: true },
    });

    if (!target) {
      throw new Error("User not found.");
    }

    if (target.role === nextRole) {
      return;
    }

    if (target.role === "SUPER_ADMIN" && nextRole === "USER") {
      const adminCount = await tx.user.count({
        where: { role: "SUPER_ADMIN" },
      });

      if (adminCount <= 1) {
        throw new Error("The last Super Admin cannot be demoted.");
      }
    }

    await tx.user.update({
      where: { id: userId },
      data: { role: nextRole as UserRole },
    });

    await tx.auditLog.create({
      data: {
        userId: admin.id,
        action: "ADMIN_USER_ROLE_CHANGED",
        entityType: "User",
        entityId: target.id,
        metadata: {
          targetEmail: target.email,
          previousRole: target.role,
          newRole: nextRole,
        },
      },
    });
  }, { isolationLevel: "Serializable" });

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  redirect("/admin/users?updated=1");
}
