"use client";

import { Suspense, useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signInAction, type ActionState } from "@/lib/actions/auth-actions";
import { Input, Label, FieldError } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";

const initialState: ActionState = {};

function SignInForm() {
  const [state, formAction] = useActionState(signInAction, initialState);
  const searchParams = useSearchParams();
  const justRegistered = searchParams.get("registered") === "1";
  const justReset = searchParams.get("reset") === "1";

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center px-6 py-12">
      <Link href="/" className="mb-10 text-lg font-semibold tracking-tight text-ink">
        nomad<span className="text-accent">.</span>
      </Link>

      <h1 className="text-xl font-semibold text-ink">Sign in</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Welcome back to your advertising workspace.
      </p>

      {justRegistered && (
        <p className="mt-4 rounded-md bg-success/10 px-3 py-2 text-sm text-success">
          Account created. Sign in to continue.
        </p>
      )}

      {justReset && (
        <p className="mt-4 rounded-md bg-success/10 px-3 py-2 text-sm text-success">
          Password updated. Sign in with your new password.
        </p>
      )}

      <form action={formAction} className="mt-8 space-y-4">
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
          />
        </div>

        <div>
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </div>

        <FieldError>{state.error}</FieldError>

        <SubmitButton className="w-full" pendingText="Signing in…">
          Sign in
        </SubmitButton>
      </form>

      <div className="mt-4 flex items-center justify-between text-sm">
        <Link
          href="/forgot-password"
          className="text-ink-muted underline underline-offset-4"
        >
          Forgot password?
        </Link>

        <Link
          href="/sign-up"
          className="font-medium text-ink underline underline-offset-4"
        >
          Create account
        </Link>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          Loading sign in...
        </div>
      }
    >
      <SignInForm />
    </Suspense>
  );
}
