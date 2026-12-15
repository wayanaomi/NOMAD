"use client";

import { Suspense, useActionState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { resetPasswordAction, type ActionState } from "@/lib/actions/auth-actions";
import { Input, Label, FieldError } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";

const initialState: ActionState = {};

function ResetPasswordForm() {
  const [state, formAction] = useActionState(resetPasswordAction, initialState);
  const token = useSearchParams().get("token") ?? "";

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center px-6 py-12">
      <Link href="/" className="mb-10 text-lg font-semibold tracking-tight text-ink">
        nomad<span className="text-accent">.</span>
      </Link>

      <h1 className="text-xl font-semibold text-ink">Choose a new password</h1>

      {!token ? (
        <p className="mt-6 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
          This reset link is missing its token. Request a new one from the forgot password page.
        </p>
      ) : (
        <form action={formAction} className="mt-8 space-y-4">
          <input type="hidden" name="token" value={token} />

          <div>
            <Label htmlFor="password">New password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
            />
          </div>

          <FieldError>{state.error}</FieldError>

          <SubmitButton className="w-full" pendingText="Saving…">
            Save new password
          </SubmitButton>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          Loading password reset...
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
