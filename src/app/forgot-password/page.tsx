"use client";

import { useActionState } from "react";
import Link from "next/link";
import { forgotPasswordAction, type ActionState } from "@/lib/actions/auth-actions";
import { Input, Label, FieldError } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";

const initialState: ActionState = {};

export default function ForgotPasswordPage() {
  const [state, formAction] = useActionState(forgotPasswordAction, initialState);

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center px-6 py-12">
      <Link href="/" className="mb-10 text-lg font-semibold tracking-tight text-ink">
        nomad<span className="text-accent">.</span>
      </Link>
      <h1 className="text-xl font-semibold text-ink">Reset your password</h1>
      <p className="mt-1 text-sm text-ink-muted">
        We&apos;ll email you a link to reset your password if an account exists.
      </p>

      {state.success ? (
        <p className="mt-6 rounded-md bg-success/10 px-3 py-2 text-sm text-success">
          If that email has an account, a reset link is on its way.
        </p>
      ) : (
        <form action={formAction} className="mt-8 space-y-4">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </div>
          <FieldError>{state.error}</FieldError>
          <SubmitButton className="w-full" pendingText="Sending…">
            Send reset link
          </SubmitButton>
        </form>
      )}

      <p className="mt-6 text-center text-sm text-ink-muted">
        <Link href="/sign-in" className="font-medium text-ink underline underline-offset-4">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
