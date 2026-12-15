import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { buildMetaAuthorizationUrl } from "@/lib/meta/oauth";
import { MetaNotConfiguredError } from "@/lib/meta/types";
import { getAppUrl } from "@/lib/env";
import {
  createMetaOAuthState,
  META_OAUTH_STATE_COOKIE,
} from "@/lib/meta/oauth-state";

export async function GET() {
  const session = await auth();

  if (
    !session?.user?.id ||
    !session.user.workspaceId
  ) {
    return NextResponse.redirect(new URL("/sign-in", getAppUrl()));
  }

  const workspace = await prisma.workspace.findFirst({
    where: {
      id: session.user.workspaceId,
      ownerId: session.user.id,
      deletionRequestedAt: null,
    },
    select: { id: true },
  });

  if (!workspace) {
    return NextResponse.redirect(new URL("/sign-in", getAppUrl()));
  }

  try {
    const { state, cookieValue } = createMetaOAuthState(
      session.user.id,
      session.user.workspaceId
    );

    const authorizationUrl = buildMetaAuthorizationUrl(state);
    const response = NextResponse.redirect(authorizationUrl);

    response.cookies.set(META_OAUTH_STATE_COOKIE, cookieValue, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 10 * 60,
      path: "/api/meta/oauth",
    });

    return response;
  } catch (error) {
    if (error instanceof MetaNotConfiguredError) {
      const url = new URL("/dashboard/meta", getAppUrl());
      url.searchParams.set("error", "not_configured");
      return NextResponse.redirect(url);
    }

    console.error("[meta-oauth-start] Failed to start OAuth flow.");
    const url = new URL("/dashboard/meta", getAppUrl());
    url.searchParams.set("error", "connect_failed");
    return NextResponse.redirect(url);
  }
}
