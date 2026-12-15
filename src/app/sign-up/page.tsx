"use client";

import { useActionState } from "react";
import Link from "next/link";
import { registerAction, type ActionState } from "@/lib/actions/auth-actions";
import { Input, Label, FieldError } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";

const initialState: ActionState = {};

export default function SignUpPage() {
  const [state, formAction] = useActionState(registerAction, initialState);

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-5 py-12 sm:px-6">
      <div className="w-full max-w-md rounded-2xl border border-border bg-white p-7 shadow-[0_16px_60px_rgba(23,20,15,0.06)] sm:p-10">
      <Link href="/" className="mb-10 inline-block text-2xl font-bold tracking-tight text-ink">
        nomad<span className="text-accent">.</span>
      </Link>
      <h1 className="text-3xl font-bold tracking-tight text-ink">Get started.</h1>
      <p className="mt-2 text-sm leading-6 text-ink-muted">
        Register to connect your Meta account and start advertising.
      </p>

      <form action={formAction} className="mt-8 space-y-4">
        <div>
          <Label htmlFor="name">Full name</Label>
          <Input id="name" name="name" autoComplete="name" required />
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
          />
          <p className="mt-1.5 text-xs text-ink-muted">
            At least 10 characters, with an uppercase letter, a lowercase letter, and a number.
          </p>
        </div>
        <FieldError>{state.error}</FieldError>
        <SubmitButton variant="accent" className="mt-2 w-full rounded-lg py-3 font-semibold" pendingText="Creating account…">
          Create account
        </SubmitButton>
      </form>

      <p className="mt-6 text-center text-sm text-ink-muted">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-semibold text-accent transition-colors hover:text-accent/80">
          Sign in
        </Link>
      </p>
      </div>
    </div>
  );
}
