import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import {
  connectMetaAccount,
  MetaAccountConflictError,
} from "@/lib/services/meta-service";
import { getAppUrl } from "@/lib/env";
import {
  META_OAUTH_STATE_COOKIE,
  verifyMetaOAuthState,
} from "@/lib/meta/oauth-state";

function clearOAuthStateCookie(response: NextResponse) {
  response.cookies.set(META_OAUTH_STATE_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
    expires: new Date(0),
    path: "/api/meta/oauth",
  });
}

function redirectWithError(error: string) {
  const destination = new URL("/dashboard/meta", getAppUrl());
  destination.searchParams.set("error", error);

  const response = NextResponse.redirect(destination);
  clearOAuthStateCookie(response);

  return response;
}

export async function GET(request: NextRequest) {
  const session = await auth();

  if (!session?.user?.id || !session.user.workspaceId) {
    return redirectWithError("invalid_state");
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
    return redirectWithError("invalid_state");
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const providerError = url.searchParams.get("error");

  const cookieValue = request.cookies.get(
    META_OAUTH_STATE_COOKIE
  )?.value;

  if (
    !state ||
    !cookieValue ||
    !verifyMetaOAuthState(
      cookieValue,
      state,
      session.user.id,
      session.user.workspaceId
    )
  ) {
    return redirectWithError("invalid_state");
  }

  // Only trust Meta's cancellation/error response after state validation.
  if (providerError) {
    return redirectWithError("access_denied");
  }

  if (!code) {
    return redirectWithError("invalid_state");
  }

  try {
    await connectMetaAccount(
      session.user.workspaceId,
      session.user.id,
      code
    );
  } catch (error) {
    if (error instanceof MetaAccountConflictError) {
      return redirectWithError("account_conflict");
    }

    console.error(
      "[meta-oauth-callback] Meta connection failed:",
      error instanceof Error ? error.name : "Unknown error"
    );

    return redirectWithError("connect_failed");
  }

  const response = NextResponse.redirect(
    new URL("/dashboard/meta?connected=1", getAppUrl())
  );

  clearOAuthStateCookie(response);

  return response;
}
