"use server";

import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "@/lib/validations/auth";
import {
  registerUser,
  requestPasswordReset,
  resetPassword,
  verifyEmail,
  DuplicateEmailError,
} from "@/lib/services/auth-service";

export interface ActionState {
  error?: string;
  success?: boolean;
}

export async function registerAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    await registerUser(parsed.data);
  } catch (error) {
    if (error instanceof DuplicateEmailError) {
      return { error: error.message };
    }
    console.error("[auth] registration failed", error);
    return { error: "Something went wrong while creating your account. Please try again." };
  }

  redirect("/sign-in?registered=1");
}

export async function signInAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: "Enter a valid email and password." };
  }

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: "/dashboard",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Incorrect email or password." };
    }
    throw error;
  }

  return { success: true };
}

export async function forgotPasswordAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return { error: "Enter a valid email address." };
  }

  await requestPasswordReset(parsed.data.email);
  // Always report success — never reveal whether an account exists.
  return { success: true };
}

export async function resetPasswordAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = resetPasswordSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const ok = await resetPassword(parsed.data.token, parsed.data.password);
  if (!ok) {
    return { error: "This reset link is invalid or has expired. Request a new one." };
  }

  redirect("/sign-in?reset=1");
}

export async function verifyEmailAction(token: string): Promise<boolean> {
  return verifyEmail(token);
}
