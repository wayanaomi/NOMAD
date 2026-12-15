import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { connectMetaAccount } from "@/lib/services/meta-service";
import { getAppUrl } from "@/lib/env";
import { STATE_COOKIE_NAME } from "../start/route";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.workspaceId) {
    return NextResponse.redirect(new URL("/sign-in", getAppUrl()));
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const expectedState = request.headers
    .get("cookie")
    ?.split("; ")
    .find((c) => c.startsWith(`${STATE_COOKIE_NAME}=`))
    ?.split("=")[1];

  const redirectWithError = (error: string) => {
    const dest = new URL("/dashboard/meta", getAppUrl());
    dest.searchParams.set("error", error);
    return NextResponse.redirect(dest);
  };

  if (!code || !state || !expectedState || state !== expectedState) {
    return redirectWithError("invalid_state");
  }

  try {
    await connectMetaAccount(session.user.workspaceId, code);
  } catch (error) {
    console.error("[meta-oauth-callback] connect failed", error);
    return redirectWithError("connect_failed");
  }

  const response = NextResponse.redirect(new URL("/dashboard/meta?connected=1", getAppUrl()));
  response.cookies.delete(STATE_COOKIE_NAME);
  return response;
}
