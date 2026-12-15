"use server";

import { revalidatePath } from "next/cache";
import { requireWorkspace } from "@/lib/session";
import {
  selectAdAccount,
  disconnectMetaAccount,
  syncAdAccounts,
} from "@/lib/services/meta-service";

export async function selectAdAccountAction(formData: FormData) {
  const { workspace } = await requireWorkspace();
  const adAccountId = String(formData.get("adAccountId"));
  await selectAdAccount(workspace.id, adAccountId);
  revalidatePath("/dashboard/meta");
}

export async function disconnectMetaAction() {
  const { workspace } = await requireWorkspace();
  await disconnectMetaAccount(workspace.id);
  revalidatePath("/dashboard/meta");
}

export async function syncAdAccountsAction() {
  const { workspace } = await requireWorkspace();
  await syncAdAccounts(workspace.id);
  revalidatePath("/dashboard/meta");
}
