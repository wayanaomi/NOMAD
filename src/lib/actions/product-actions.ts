"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireWorkspace } from "@/lib/session";
import { createProductSchema, createProduct, activateProduct } from "@/lib/services/product-service";
import type { ActionState } from "@/lib/actions/auth-actions";

export async function createProductAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { workspace } = await requireWorkspace();

  const parsed = createProductSchema.safeParse({
    name: formData.get("name"),
    type: formData.get("type"),
    category: formData.get("category"),
    description: formData.get("description"),
    price: formData.get("price") || undefined,
    currency: formData.get("currency") || undefined,
    checkoutUrl: formData.get("checkoutUrl") || "",
    deliveryUrl: formData.get("deliveryUrl") || "",
    imageUrl: formData.get("imageUrl") || "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const product = await createProduct(workspace.id, parsed.data);
  redirect(`/dashboard/products/${product.id}`);
}

export async function activateProductAction(productId: string) {
  const { workspace } = await requireWorkspace();
  await activateProduct(workspace.id, productId);
  revalidatePath("/dashboard/products");
}
