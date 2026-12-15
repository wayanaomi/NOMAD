"use server";

import { signOut, auth } from "@/auth";
import {
  AccountDeletionError,
  deleteUserAccount,
} from "@/lib/services/account-deletion-service";

export interface AccountDeletionState {
  error?: string;
}

export async function deleteAccountAction(
  _previousState: AccountDeletionState,
  formData: FormData
): Promise<AccountDeletionState> {
  const session = await auth();

  if (!session?.user?.id) {
    return { error: "Your session has expired. Please sign in again." };
  }

  const currentPassword = String(formData.get("currentPassword") ?? "");
  const confirmation = String(formData.get("confirmation") ?? "");
  const acknowledgeMetaCampaigns =
    formData.get("acknowledgeMetaCampaigns") === "on";

  if (!currentPassword) {
    return { error: "Enter your current password." };
  }

  try {
    await deleteUserAccount({
      userId: session.user.id,
      currentPassword,
      confirmation,
      acknowledgeMetaCampaigns,
    });
  } catch (error) {
    if (error instanceof AccountDeletionError) {
      return { error: error.message };
    }

    console.error("[account-deletion] Failed to delete account:", error);
    return {
      error: "We couldn't delete your account. Please try again or contact support.",
    };
  }

  await signOut({ redirectTo: "/" });
  return {};
}
