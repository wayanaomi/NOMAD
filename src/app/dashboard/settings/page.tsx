import { requireWorkspace } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { requestEmailVerification } from "@/lib/services/auth-service";
import { revalidatePath } from "next/cache";
import { DeleteAccountForm } from "./delete-account-form";

export default async function SettingsPage() {
  const { userId, workspace } = await requireWorkspace();
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });

  async function resendVerification() {
    "use server";
    await requestEmailVerification(userId);
    revalidatePath("/dashboard/settings");
  }

  return (
    <div className="w-full max-w-xl min-w-0 space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Settings</h1>
        <p className="mt-1 text-sm text-ink-muted">Your account and workspace details.</p>
      </div>

      <Card className="min-w-0 p-4 sm:p-6">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Account</p>
        <p className="mt-2 text-sm text-ink">{user.name}</p>
        <p className="text-sm text-ink-muted">{user.email}</p>
        {!user.emailVerifiedAt ? (
          <form action={resendVerification} className="mt-4 w-full sm:w-auto">
            <Button variant="secondary" type="submit">
              Resend verification email
            </Button>
          </form>
        ) : (
          <p className="mt-3 text-xs text-success">Email verified</p>
        )}
      </Card>

      <Card className="min-w-0 p-4 sm:p-6">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Workspace</p>
        <p className="mt-2 text-sm text-ink">{workspace.name}</p>
        <p className="text-sm text-ink-muted">/{workspace.slug}</p>
      </Card>

      <DeleteAccountForm />
    </div>
  );
}
