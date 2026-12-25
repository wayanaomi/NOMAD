import { z } from "zod";
import { prisma } from "@/lib/db";
import { lockActiveWorkspace } from "@/lib/services/workspace-lock";

export const createProductSchema = z.object({
  name: z.string().trim().min(2).max(140),
  type: z.enum(["DIGITAL", "PHYSICAL", "SERVICE"]),
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().min(10).max(4000),
  price: z.coerce.number().positive().optional(),
  currency: z.string().trim().length(3).optional(),
  checkoutUrl: z.string().trim().url().optional().or(z.literal("")),
  deliveryUrl: z.string().trim().url().optional().or(z.literal("")),
  imageUrl: z.string().trim().url().optional().or(z.literal("")),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;

export async function createProduct(workspaceId: string, input: CreateProductInput) {
  return prisma.$transaction(async (tx) => {
    await lockActiveWorkspace(tx, workspaceId);

    return tx.product.create({
      data: {
        workspaceId,
        name: input.name,
        type: input.type,
        category: input.category,
        description: input.description,
        price: input.price,
        currency: input.currency ?? "NGN",
        checkoutUrl: input.checkoutUrl || null,
        deliveryUrl: input.deliveryUrl || null,
        imageUrl: input.imageUrl || null,
        status: "DRAFT",
      },
    });
  });
}

export async function activateProduct(workspaceId: string, productId: string) {
  return prisma.$transaction(async (tx) => {
    await lockActiveWorkspace(tx, workspaceId);

    const product = await tx.product.findFirst({
      where: { id: productId, workspaceId },
      select: { id: true },
    });

    if (!product) throw new Error("Product not found in this workspace.");

    return tx.product.update({
      where: { id: product.id },
      data: { status: "ACTIVE" },
    });
  });
}

export async function listWorkspaceProducts(workspaceId: string) {
  return prisma.product.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "desc" },
    include: { faqs: true },
  });
}
