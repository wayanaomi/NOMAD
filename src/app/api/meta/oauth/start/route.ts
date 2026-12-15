import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { buildMetaAuthorizationUrl } from "@/lib/meta/oauth";
import { MetaNotConfiguredError } from "@/lib/meta/types";
import { getAppUrl } from "@/lib/env";

export const STATE_COOKIE_NAME = "meta_oauth_state";

export async function GET() {
  const session = await auth();
  if (!session?.user?.workspaceId) {
    return NextResponse.redirect(new URL("/sign-in", getAppUrl()));
  }

  const state = randomBytes(24).toString("hex");

  try {
    const authorizationUrl = buildMetaAuthorizationUrl(state);
    const response = NextResponse.redirect(authorizationUrl);
    response.cookies.set(STATE_COOKIE_NAME, state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 10,
      path: "/",
    });
    return response;
  } catch (error) {
    if (error instanceof MetaNotConfiguredError) {
      const url = new URL("/dashboard/meta", getAppUrl());
      url.searchParams.set("error", "not_configured");
      return NextResponse.redirect(url);
    }
    throw error;
  }
}
